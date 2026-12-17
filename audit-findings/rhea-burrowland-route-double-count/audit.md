# Rhea Finance / Burrowland — route minimum double-count

**Incident:** 2026-04-16, ~08:22–09:42 UTC (execution window)
**Loss:** ~$18.4M, Rhea's own figure of 2026-04-17
**Chain:** NEAR
**Contract:** `contract.main.burrow.near` — the Burrowland lending + margin engine, the "Rhea Lend" product
**Vulnerable code:** `ref-finance/burrowland`, `contracts/contract/src/margin_trading.rs` L101-L113
(`RefV1TokenReceiverMessage::get_token_out`), consumed by `verify_token_out` in the
`internal_margin_open_position` gate
**Class:** route/accounting mismatch — a caller-declared minimum is summed across route legs that
re-use each other's output, then used as the position's value for the loan authorisation, and never
reconciled with the settled amount

---

## 1. Verdict

The margin engine authorised a loan against a number the borrower typed, and then settled against a
number the DEX returned, and **no code path compared the two**.

The comparison that existed — `is_min_amount_out_reasonable()`, which does consult Pyth — is a
*lower* bound: `declared >= oracle_value - slippage`. It rejects a minimum that is too small. It
accepts every minimum that is too large, which is the only direction that matters when the number is
being used as collateral.

So the exploit is not an oracle manipulation. The oracle was never wrong. It was asked a question
with no upper answer, and the answer it gave ("this minimum is not too low") was true and useless.

The second half of the defect is temporal. The health gates run **before** the swap, on the declared
minimum; the settlement runs **after** the swap, on the delivered amount, and only reverts if the
swap fails outright (`amount_in_used == 0`). A swap that consumes the entire borrow and returns dust
is, at that boundary, indistinguishable from a perfect fill. The position is then written to storage
with its true value — dust — and is instantly insolvent, which is what produced the forced-liquidation
cascade and the bad debt booked against the reserve pool.

---

## 2. What the protocol does, in its own terms

Opening a margin position in Burrowland is a two-phase trade:

1. **Authorise.** The user supplies collateral `token_c`, chooses debt `token_d` and position asset
   `token_p`, and asks to borrow `token_d_amount`. Because the position asset does not exist yet,
   the caller must also supply a `SwapIndication`: the dex, and a Ref-v1 message describing the
   route that will turn the borrowed `token_d` into `token_p`. From that message the contract
   derives `min_token_p_amount` — the minimum it expects the route to deliver — and runs every
   safety check against it: the oracle sanity check, the liquidatable check, the force-closeable
   check, and the leverage cap.
2. **Settle.** The borrowed `token_d` is sent to Ref with a `client_echo` naming the position.
   Ref executes the route and `ft_transfer_call`s the output back to Burrowland, which credits
   whatever arrives.

Phase 1 decides how much money leaves. Phase 2 decides what the position is worth. The exploit is
that phase 2 has no opinion about phase 1.

---

## 3. The defect, in one expression

`margin_trading.rs` L109-L112:

```rust
        let action = actions.last().unwrap();
        let token_out = action.get_token_out();
        let min_amount_out = actions.iter().filter(|a| a.get_token_out() == token_out).map(|a| a.get_min_amount_out()).sum();
        (token_out, min_amount_out)
```

The terminal token is read from the last action — correct. Then every action whose `token_out`
equals that token contributes its `min_amount_out` to a sum. The idiom encodes a legitimate
assumption about **split routes**: several parallel branches, each ending in `token_out`, so the
total guaranteed delivery is the sum of the branches. Under that assumption the code is right.

The predicate does not test "terminal". It tests "produces the final token", which is also true of
an intermediate leg that converts into `token_out` and immediately hands it to the next pool. A
route that visits `token_out` k times contributes k terms to the sum, and only the last one is a
delivery. The attacker chose k, and chose each `min_amount_out`, and chose the pool prices that made
each intermediate minimum satisfiable.

The two consequences:

* `min_token_p_amount` is unbounded from above, by construction.
* Every downstream gate inherits it: `is_min_amount_out_reasonable`, `is_open_position_liquidatable`,
  `is_open_position_forcecloseable`, and the base-token-limit accounting
  (`base_token_amount = min_token_p_amount` when the base token is the position token).

The mirror function `get_token_in()` (L88-L99) sums every action whose `token_in` equals the first
action's `token_in`, for the same reason and with the same weakness. It was not needed for this
exploit — the output side alone was enough — but it is the same defect and a patch that fixes only
`get_token_out` leaves a symmetric hole on the input side.

---

## 4. Why the oracle check did not catch an inflated minimum

`utils.rs` L39-L53, with `MAX_RATIO = 10_000`:

```rust
    let value_in =
        BigDecimal::from_balance_price(amount_in, price_in, asset_in.config.extra_decimals);
    let amount_out = value_in.to_balance_in_price(price_out, asset_out.config.extra_decimals);
    min_amount_out
        >= amount_out - u128_ratio(amount_out, max_slippage_rate as u128, MAX_RATIO as u128)
```

This is a floor with a slippage allowance. With a 10% allowance it accepts any
`min_amount_out >= 0.9 * oracle_value`. It accepts `10^6 * oracle_value`. It accepts
`3.26 * 10^22` when the oracle implies `10^9` — we ran that against a transcription of the
predicate (see `poc.md` §6) and all three pass.

That is not a bug in the predicate. It is a correct consumer-protection check: its job is to stop
the *user* from being filled at a worse price than the oracle implies, so it bounds the minimum from
below. It was then placed in a function whose job is to decide how much money to lend, where the
dangerous direction is above. In the audit-findings vocabulary: **right check, wrong threat model.**
A solvency control needs a two-sided band — `oracle*(1-slip) <= declared <= oracle*(1+slip)` — and
that upper half is what was missing.

Note what this costs the "oracle manipulation" framing that circulated in the first hours of the
incident (CertiK's initial note blamed fake tokens misleading "the oracle and validation layer").
No price feed was moved. The position token in the successful routes was a real, Pyth-priced asset;
only the *quantity* the contract believed it would receive was fabricated. Correcting this matters
for the fix: hardening the oracle would not have stopped this, and did not stop it.

---

## 5. Why the leverage cap did not cap the loss either

The cap is real and it is independent of `token_p`:

```rust
        //   leverage rate less than max leverage rate
        assert!(
            self.get_open_position_lr(
                token_c_amount, /* ... */ token_d_amount, /* ... */
            ).unwrap()
                <= BigDecimal::from(mbtl.max_leverage_rate as u32),
            "Leverage rate is too high"
        );
```

`get_open_position_lr` is `debt_value / collateral_value` with collateral taken from `token_c` only.
So the borrow is hard-bounded by `L * C`, where `L = max_leverage_rate` for the pair's base token and
`C` is the posted collateral. The inflated minimum does not buy extra leverage; what it buys is
**permission to open** a position at the maximum leverage whose swap will return nothing.

Algebra (ours, derived from the code, not from any report): the position opens with debt `D = L*C`
and settles with position value `≈ 0`. The bad debt booked against the protocol is `D - C` if the
collateral is fully seized, less if the liquidator recovers it at a discount:

```
protocol_loss_per_position  ≤  (L - 1) * C        (upper bound: collateral worthless to the protocol)
```

At `L = 3` that is `2C`; draining $18.4M of uncollectible debt therefore required on the order of
$9.2M of collateral that the attacker was willing to strand (at `L = 5`, ~$4.6M). We do not present
that as a measured capital figure — the per-position sizes are not public and would need trace
reconstruction — but the form of the bound is forced by the code, and it changes the character of
the attack: this was a **capital-intensive** exploit (post value, extract `L-1` times it, repeat
until the reserve pool is empty), not a code trick that minted money from nothing. The reported
operational shape — 42 hours of preparation, 5 worker wallets within 10 seconds of each other,
1,142 transactions — is **consistent with** a capital-intensive campaign of many positions rather than
a few; we do not claim the preparation timeline was *caused* by the leverage bound.

---

## 6. Numbers, and two corrections

| quantity | value | source |
|---|---|---|
| loss, final | **~$18.4M** | Rhea, 2026-04-17 |
| loss, first estimate | ~$7.6M | CertiK Alert, 2026-04-16 ("at least") |
| loss, third-party forensic | ~$18.6M across 1,142 tx | QuillAudits |
| validated minimum (one representative worker tx) | 32,595,520,035,000,000,000,000 | Defi_Nerd_sec, relayed by rekt.news |
| actually delivered by Ref (same tx) | 7,925 | same |
| ratio of the two raw integers | **4.113 × 10^18** | our arithmetic |

**Correction 1 — the published multiple is wrong.** The article states the gap was "more than 4.1
million times". `32,595,520,035,000,000,000,000 / 7,925 = 4.11 × 10^18`, which is 4.1 *quintillion*,
not 4.1 million: the stated figure understates the ratio by exactly 10^12. This does not change the
narrative, only the number, and the true figure makes the point harder — the validated floor
exceeded the delivery by eighteen orders of magnitude.

**Correction 2 — we do not use the absolute magnitudes in our own claims.** Both figures are in the
endpoint token's atomic units. If the endpoint is 6-decimal USDC, `3.26 × 10^22` atomic units is
3.3 × 10^16 USDC, which cannot be a real validated minimum for a position of this size; the same
number at 24 decimals is 0.0326 USDC, which cannot have authorised a loan that mattered. We cannot
reconcile the published pair into one consistent unit story, so we treat **the ratio** as reliable
(both figures are the same unit, so the ratio is unit-free) and the absolute values as reported but
unreconciled. Every quantitative statement about capital in §5 is derived from the code, not from
this pair.

---

## 7. Was this sophisticated?

The bug is not. It is one `.filter().sum()` on a line that has been wrong since 2024-05-29
(`baa55f7`, `git log -S` on the summed expression) and that five signed audit reports sit next to in
the repository root (`blocksec-audit-signed-1.pdf`, `blocksec-audit-signed-2.pdf`,
`blocksec_burrowland_v3_signed.pdf`, `blocksec_burrowland_pyth_v1.0-signed.pdf`,
`block_ref_lp_as_collateral_v1.0-signed.pdf`). A competent reviewer looking at the function for
sixty seconds with "what if the route is not a split route?" in mind finds it.

The operation is sophisticated, for a specific structural reason: the per-leg minima had to be
**simultaneously huge and satisfiable**. Ref enforces `min_amount_out` per action, so inflating a
leg's minimum is not free — the pool must actually pay it. The attacker solved that by owning the
pools: seed them with real USDC, let the route bounce `... → USDC → fake → USDC → ...` so each
USDC-producing leg declares a minimum the attacker's own liquidity satisfies, then let the terminal
leg deliver dust because the terminal pool's real depth is dust. The borrowed asset ends up
distributed across the cluster and the seed USDC ends up in the last pool; `remove_liquidity`
afterwards recovers both. That is a closed loop by construction, and it is why the pool cluster is
25 consecutive ids (8514–8538) in three deliberate layers rather than a few opportunistic pools, and
why 123 fake-token contracts share one code hash (`BBeoVgxZC5Ce1ef7nErevX98QonNsedBFfqzep5RV1Vu`)
and expose no NEP-141 metadata: uniformity was the point, not the tokens.

So: trivial defect, non-trivial engineering to make the trivial defect *profitable at scale*, plus
a capital requirement (§5) that is consistent with the funding operation routed through `intents.near`. The
sophistication is in the plumbing, and the lesson is not "watch for clever bugs" but "a validation
function that recomputes the caller's own number has authenticated nothing".

---

## 8. On-chain shape (reported, not independently traced here)

Preparation from 2026-04-13; subject wallet created 2026-04-15 with dust NEAR and funded through
`intents.near` within five minutes, then fanning capital to 423 intermediary addresses. Pool
creation on `v2.ref-finance.near`: eight `add_simple_pool` calls on 2026-04-15 22:08–22:49 UTC,
landing ids 8528–8538 (QuillAudits reports the wider 8514–8538 cluster), each seeded by
`add_liquidity` at attacker-chosen ratios; ~21 intermediary accounts deleted within ~30 seconds at
22:48–22:49. Positions opened 2026-04-16 08:22–09:42 UTC across five worker accounts, each running
the same script (deploy pools → seed → receive collateral → deposit → open poisoned position →
withdraw → remove liquidity → consolidate). Representative worker open tx:
`4H5kQ4HNWX4cqdksbwarbwmVZYVwRub25eWT2k97r1AN`; attacker NEAR account
`31ac7a27…a540`.

We have not executed these transactions and do not present them as verified by us; see
`poc.md` §8 for exact provenance.

---

## 9. The fix, in one line each

1. `get_token_out` returns the **terminal leg's** `min_amount_out`. Nothing else is a guarantee.
2. Reject any route where a non-terminal action's `token_out` is consumed by a later action
   (recycled output), and symmetrically for `token_in`.
3. Make `is_min_amount_out_reasonable` two-sided.
4. In `on_open_trade_return`, require `amount >= min_token_p_amount` (after decimal scaling) and
   re-run the health and leverage checks on the settled position; unwind if they fail.
5. Restrict route legs to registered pools/tokens — the engine currently accepts any Ref pool id.

`fix.md` has the diffs, the tests, and the scorecard. Note that the deployed protocol was not
patched: margin trading was retired permanently, which is why there is no upstream fix to compare
against and why the diffs there are ours.

---

## 10. Not established

* Whether the April 2026 deployed wasm was byte-identical in this function to the mirror at
  `2110c70`. The mirror is public, is the commit the public write-ups cite, and has no later patch;
  we did not verify the deployed code hash.
* the `max_leverage_rate` actually configured for the exploited pairs, and therefore the true value
  of `C` in §5.
* how much collateral the liquidators recovered, i.e. where in the `[0, (L-1)C]` band the per-position
  loss sat.
* whether any intermediate leg ever hit the `token_in` sum or whether the route was built with
  explicit `amount_in` on every leg (the model in `poc.md` assumes the latter, which is the only
  shape that satisfies `verify_token_in`).
