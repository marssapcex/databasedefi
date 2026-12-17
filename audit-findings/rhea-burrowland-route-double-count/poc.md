# PoC — engineering a route that Burrowland validates and Ref under-delivers

This is not an exploit script. It is the construction, step by step, in the order an operator has to
solve it, with each step tied to the line of code that permits it. Everything marked `[code]` is
quoted or derived from `ref-finance/burrowland@2110c70`; everything marked `[reported]` comes from
public incident write-ups; everything marked `[derived]` is our own reasoning or arithmetic, and the
model at the end is ours and runnable.

---

## 0. The three questions to answer before writing any code

An operator reading `margin_position.rs` has to answer:

1. **What number decides how much I can borrow?** `min_token_p_amount`, and it comes from *my*
   swap message `[code]`.
2. **What bounds that number?** The oracle check. Which direction? Need to read `utils.rs` `[code]`.
3. **What compares that number to what I actually get?** Need to read the settle path `[code]`.

The answers are: my message; only from below; and nothing. Every remaining step is engineering
around those three facts.

---

## 1. Recon against the live contract (read-only, no transactions)

| question | how to answer | why it decides the attack |
|---|---|---|
| Which dex ids are registered, and at which version? | `get_margin_config` / view on `contract.main.burrow.near`; `registered_dexes` | the route must be a Ref **v1** message; v2 takes a different branch in `verify_token_out` |
| Which token triples are accepted? | `margin_config.check_pair` `[code]`: `token_c` must equal `token_d` or `token_p`; `token_d != token_p` | `token_p` must be a registered Burrowland asset with a Pyth price — so the *endpoint* has to be a real asset, which is why the fake tokens are intermediates, not the terminal |
| What is `max_leverage_rate`, `min_safety_buffer`, `max_common_slippage_rate` for the base token? | `get_margin_base_token_limits` / the default struct | sets how big a borrow each unit of collateral unlocks (and thus the capital requirement, `audit.md` §5) |
| What is `min_borrowed_amount` for the debt asset? | same config | floor on position size |
| Is the debt asset borrowable and deep? | `can_borrow`, reserve balances | the exploit needs the reserve to actually pay out |
| Does the swap message have to spend exactly the borrow? | `verify_token_in(token_d_id, token_d_amount)` `[code]` | every leg with `token_in == token_d` must carry explicit `amount_in`, and they must sum to the borrow |

The two structural facts to take away from recon: the route is unconstrained (no pool or token
whitelist — see `parse_swap_indication` in `src.md` §7), and the *position token must be real*, so
the manipulation has to happen in the middle of the route, not at its end.

---

## 2. Build the endpoint that cannot be argued with

A route has to start at the borrowed asset and end at a Pyth-priced registered asset. Since the
number that matters is the sum over all legs producing that asset, the asset should be one that can
be visited many times in one route: USDC. `[reported]` the observed routes bounce
`zec.omft.near → fake → fake → USDC → fake → USDC → … → fake → USDC`.

Next, the fake tokens. `[reported]` 123 contracts, all sharing code hash
`BBeoVgxZC5Ce1ef7nErevX98QonNsedBFfqzep5RV1Vu`, none exposing NEP-141 metadata, deployed on implicit
accounts on the morning of 2026-04-16. Two properties matter:

* **Uniformity** — one wasm, many accounts: deployment cost is trivial and no single contract is a
  fingerprint.
* **No metadata** — nothing to standardise against, nothing to display, and nothing for a UI or a
  scanner to compare to a known token list.

`[derived]` A fake token does not need to hold value. It needs to be *swappable* inside pools whose
price the attacker sets, and it must never be the terminal asset, because the terminal asset has to
pass `prices.get_unwrap(&token_p_id)`.

---

## 3. Build the pool cluster as a closed loop

`[reported]` 25 consecutive pool ids on `v2.ref-finance.near` (8514–8538), layered: ZEC against
first-stage fakes, fake-to-fake cross pools, and fake-to-USDC pools. Eight `add_simple_pool` calls on
2026-04-15 22:08–22:49 UTC for the 8528–8538 range.

Why a *closed loop* and not just a bad pool: a leg's `min_amount_out` is enforced by Ref. Inflating
minima is only possible if the pools actually pay out, so the attacker needs real liquidity at the
legs that declare large minimums. Seeding USDC into the cluster and then routing
`USDC → fake → USDC` repeatedly means:

* every USDC-producing leg can declare a large minimum, and be satisfied, because the USDC came from
  the attacker's own seed;
* the USDC that comes out is spent again on the next hop, so nothing accumulates;
* after the positions are open, the seed is sitting in the last pool of the loop and
  `remove_liquidity` takes it back `[reported]`.

The borrowed asset (`token_d`, e.g. ZEC) enters the first pool and stays in the cluster; it is
recovered the same way. This is the part of the operation that is genuinely clever: it converts
"declared minimum" from a bound on the trade into a dial the attacker turns, without ever needing a
pool that Ref would refuse to trade against.

---

## 4. Choose the declared minimum

The borrow is authorised by five checks (`src.md` §8). Written out for a position with collateral
`C`, borrow `D`, declared minimum `P`, prices `p_c, p_d, p_p`:

```
oracle_out = D * p_d / p_p                                   (utils.rs, ignoring decimals)
[1]  P >= oracle_out * (1 - slippage)                        oracle floor        <- only lower bound
[2]  C*p_c + P*p_p  >=  D*p_d + buffer  ... and not below   liquidatable check  <- needs P large
[3]  C*p_c + P*p_p  >=  D*p_d                               forcecloseable      <- needs P large
[4]  D*p_d / (C*p_c) <= L                                    leverage cap        <- independent of P
[5]  P == sum of min_amount_out over legs producing token_p  verify_token_out    <- P from my message
```

`[derived]` [4] is the only check that is not a function of `P`, so it is the binding constraint on
the borrow; [2] is what forces `P` to be inflated in the first place. Vertically integrate:

```
L*C of debt requires  P >= (L*C*p_d - C*p_c)/p_p   ≈   (L-1) * C * p_c/p_p   (for token_c == token_p priced)
```

i.e. the attacker must declare a position value of roughly `(L-1)` times the collateral to open at
maximum leverage with a route that will deliver nothing. That is the number to hit, and [5] says the
attacker can hit it with any route whose legs sum to it, and [1] says nothing will complain.

---

## 5. The route

Shape, with `amount_in: None` on every non-first leg so each hop consumes the previous output
(`RefV1SwapAction.amount_in` doc comment, `src.md` §1):

```
[0]  zec  -> f0      amount_in = D          min_amount_out = 1        (borrow enters)
[1]  f0   -> usdc    amount_in = None       min_amount_out = U0       (seed pays)
[2]  usdc -> f1      amount_in = None       min = 1
[3]  f1   -> usdc    amount_in = None       min_amount_out = U1       (seed pays)
[4]  usdc -> f2      amount_in = None       min = 1
[5]  f2   -> usdc    amount_in = None       min_amount_out = U2       (seed pays)
...
[2k] fake -> usdc    amount_in = None       min_amount_out = dust     (terminal real depth)
```

* Every `[odd]` leg declares a minimum the attacker's own seed satisfies, so Ref executes it.
* The terminal leg is the only one whose minimum is really a promise about delivery, and it is dust.
* `get_token_out()` sums `U0 + U1 + U2 + ... + dust` and calls it the position value.

Reported magnitudes for one worker transaction `[reported]`: validated minimum
`32,595,520,035,000,000,000,000`, delivered `7,925`. See `audit.md` §6 for the two corrections we
make to that pair (the published multiple is 10^12 too small; the absolute values do not reconcile
into a single unit story).

---

## 6. The accounting, modelled

Runnable model of both the shipped parser and the corrected one, plus the oracle predicate. Output
is real output from `python3` on this file's code, not illustrative.

```python
def buggy_get_token_out(actions):
    token_out = actions[-1]["token_out"]
    return token_out, sum(a["min_amount_out"] for a in actions if a["token_out"] == token_out)

def honest_get_token_out(actions):
    return actions[-1]["token_out"], actions[-1]["min_amount_out"]

def leg(tin, tout, amount_in, min_out):
    return dict(token_in=tin, token_out=tout, amount_in=amount_in, min_amount_out=min_out)

def build(k, seed):                       # k recycling legs of `seed`, then a dust terminal
    acts = [leg("zec", "f0", 1, seed)]
    for i in range(1, k):
        acts.append(leg(f"f{i-1}", "usdc", None, seed))
        acts.append(leg("usdc", f"f{i}", None, 1))
    acts.append(leg(f"f{k-1}", "usdc", None, seed))
    acts.append(leg("usdc", "f_dust", None, 1))
    acts.append(leg("f_dust", "usdc", None, 7_925))
    return acts
```

```
 k          buggy validated min   terminal leg      ratio
 1            1,000,000,007,925          7,925 126,182,966x
 2            2,000,000,007,925          7,925 252,365,932x
 4            4,000,000,007,925          7,925 504,731,862x
 8            8,000,000,007,925          7,925 1,009,463,723x
```

The ratio scales linearly in `k` and in the seeded amount, and `k` is free. The published 10^18
figure is the same mechanism with a seeded amount eight orders of magnitude larger than the toy
above — no extra insight, just a bigger dial.

The oracle predicate, transcribed from `utils.rs` with `MAX_RATIO = 10_000` and a 10% slippage band:

```
declared                  1,000,000,000 vs oracle 1,000,000,000 -> PASS
declared          1,000,000,000,000,000 vs oracle 1,000,000,000 -> PASS
declared 32,595,520,035,000,000,000,000 vs oracle 1,000,000,000 -> PASS
```

`is_min_amount_out_reasonable` is structurally incapable of returning `FAIL` for an inflated value.
There is no threshold to tune and no oracle to manipulate; the check simply has no upper half.

---

## 7. Open, settle, cascade

1. **Open.** `internal_margin_open_position` passes all five checks, withdraws `C` from the
   account's supply, books `D` as `margin_pending_debt`, inserts the position with
   `token_p_amount: 0`, and `ft_transfer_call`s `D` to Ref with the `client_echo` naming the
   position `[code]`.
2. **Execute.** Ref walks the route, enforcing each leg's `min_amount_out`. Every intermediate
   minimum is satisfied by the attacker's own seeded liquidity. The terminal leg returns dust.
3. **Settle.** Ref `ft_transfer_call`s the dust back with the echo. Burrowland's receiver checks the
   *sender* and the *position id*, not the amount, and calls `on_open_trade_return(account, amount)`
   which does `asset_position.margin_position += amount` and `mt.token_p_amount += amount`, then
   emits `margin_open_succeeded` `[code]`.
4. **The position is now genuinely insolvent** — stored value dust, debt `D` — and the health gates
   that would have caught it are the ones that ran in step 1, on the declaration, before the swap.
5. **Forced liquidation.** `is_mt_liquidatable` / `is_mt_forcecloseable` on the stored position are
   true immediately. `[reported]` the resulting cascade "depleted the protocol's reserve pool and
   compounded the losses beyond the initial borrow" — bad debt from the positions lands in
   `protocol_debts` against the reserve.
6. **Recover the seed.** `remove_liquidity` from the cluster, consolidate to the master, repeat.

Note precisely what step 5 does and does not mean. It is not a second, independent loss: the debt
`D` was already gone at step 2, and the liquidation only determines how much of it the collateral
covers. It is, however, the point where the loss becomes the protocol's rather than the attacker's,
and where the size of the loss stops being a function of the declared number and starts being a
function of the collateral ratio (`audit.md` §5).

---

## 8. Provenance

| claim | status |
|---|---|
| `get_token_out` sums `min_amount_out` over all legs whose `token_out` equals the terminal token | **source-quoted** — `margin_trading.rs` L101-L113, commit `2110c7047f…`, quoted verbatim in `src.md` §4 |
| the terminal token itself is taken from the last action | **source-quoted** — L109-L110 |
| `verify_token_out` compares the parsed value to the caller's own value | **source-quoted** — L234-L248 |
| `get_token_in` has the symmetric defect | **source-quoted** — L88-L99 |
| `is_min_amount_out_reasonable` is a lower bound only | **source-quoted** — `utils.rs` L39-L53, `MAX_RATIO = 10_000` |
| all four safety gates consume the declared minimum | **source-quoted** — `margin_position.rs` L268-L392 |
| leverage is `debt/collateral` on `token_c` only | **source-quoted** — `get_open_position_lr`, L242-L264 |
| the position is stored with `token_p_amount: 0` and set to the delivery at settle | **source-quoted** — L56-L75, L395-L420, `on_open_trade_return` L328-L398 |
| settlement authenticates sender + position id, not amount | **source-quoted** — `fungible_token.rs` L100-L120 |
| only a fully refunded swap unwinds the position | **source-quoted** — `callback_dex_trade`, L742-L797 |
| route legs are not whitelisted by pool or token | **source-quoted** — `parse_swap_indication` L331-L355, `check_pair` L46-L65 |
| the defect is ~23 months old | **derived** — `git log -S` on the summed expression → `baa55f7` (2024-05-29); `get_token_out` introduced `d32329d` (2023-12-28) |
| $18.4M total, $7.6M first estimate, $18.6M/1,142 tx forensic | **reported** — Rhea, CertiK, QuillAudits |
| the validated/delivered pair `3.26e22` / `7,925` | **reported** — Defi_Nerd_sec via rekt.news; we correct the derived multiple and do **not** rely on the absolute values |
| 123 fake tokens, one code hash, no NEP-141 metadata | **reported** — Rhea + QuillAudits |
| 25-pool cluster 8514–8538, three layers | **reported** — Defi_Nerd_sec; Rhea's own statement says eight `add_simple_pool` calls, ids 8528–8538 |
| 423 intermediary addresses, 5 workers, 42h preparation | **reported** — QuillAudits / Rhea |
| the algebra `P ≈ (L-1)*C` and `loss ≤ (L-1)*C` | **derived by us** from the quoted assertions; no report states it, and we do not claim the true `L` or `C` |
| the model's numbers | **derived by us**, run locally; reproduce from §6 |
| the specific transactions listed | **reported, not executed or verified by us** — we did not trace NEAR |
| the deployed April-2026 wasm matched `2110c70` in this function | **not claimed** — see `audit.md` §10 |
| that a fix was deployed | **not claimed** — the upstream has no post-incident patch; the feature was retired |
