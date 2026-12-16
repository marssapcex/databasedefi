# 2023-06 — SHIDO migration (variant 2): `claimTokens()` scales the **raw** 9-decimal V1 balance by `10⁹` to mint 18-decimal V2 — a 1:1 **count** bridge between a near-worthless thin-pool V1 and a deep-pool V2; buy 10,436,986,704,133,494,387 raw V1 for 39 WBNB and claim 1.0437e28 raw V2: ~976.98 WBNB

**Incident summary:** Same incident as `2023-06-SHIDO_exp`, framed as a decimal-scaling bug. **`ShidoLock`** (`0xaF0CA21363219C8f3D8050E7B61Bb5f04e02F8D4`, v0.8.19) bridges SHIDO V1 (`SHIDOInu`, `AntiBotLiquidityGeneratorToken` `0x733Af324146DCfe743515D8D77DC25140a07F9e0`, **9 decimals**, thin ~82-WBNB pool) to SHIDO V2 (`StandardToken` `0xa963eE460Cf4b474c35ded8fFF91c4eC011FB640`, **18 decimals**, deep ~1,194-WBNB pool `0x0fb0dA54b6eF183fB4b67BFe01af44e06D576Ef3`). `claimTokens()` executes `uint256 amount = userShidoV1[msg.sender] * 10 ** 9;` — the correct decimal adjustment but the wrong **value** policy: it preserves token *count* (N V1 → N V2), which is only fair if one V1 is worth one V2. V2 is paid from the migration **reward wallet** `0x7ef6E527969054afbc0980E00C51D2E645b4A5ef`, pre-funded with the whole V2 supply and unlimited allowance to the lock.

Attack (BSC, block **29,365,171**, 23 June 2023, tx `0x72f8dd2bcfe2c9fbf0d933678170417802ac8a0d8995ff9a56bfbabe3aa712d6`; attacker EOA `0x69810917928b80636178b1bb011c746efe61770d`, contract `0xcdb3d057ca0cfdf630baf3f90e9045ddeb9ea4cc`; 40 WBNB flash loan):
1. buys **10,436,986,704,133,494,387 raw SHIDOInu** (~10.4 billion tokens) for **39 WBNB** in the thin V1 pool;
2. **`lockTokens()`** — deposits all of it; `userShidoV1[attacker] = 1.0437e19`;
3. **`claimTokens()`** — receives `1.0437e19 × 1e9 = 1.0437e28` raw SHIDO V2;
4. sells V2 into the deep pool for **≈976.98 WBNB** (~$283K at the time).

**Loss: ~976.98 WBNB (≈$283K).** Bug class: **token-migration decimal-scaling error — raw 9-decimal balance × 10⁹ to mint 18-decimal V2, granting 1e9× the intended value**.

| Field | Value |
|---|---|
| Date | 2023-06-23 (block **29,365,171**) |
| Chain / block | BSC |
| Vulnerable contract | `ShidoLock` `0xaF0CA21363219C8f3D8050E7B61Bb5f04e02F8D4` (v0.8.19 opt 1) — `claimTokens()` line 135 |
| Victim | Reward wallet `0x7ef6E527…A5ef`; SHIDO-V2/WBNB pair `0x0fb0dA54…6Ef3` |
| Tokens | SHIDO V1 `0x733Af324…F9e0` (9 dec); SHIDO V2 `0xa963eE46…B640` (18 dec) |
| Attacker | EOA `0x69810917…770d` / contract `0xcdb3d057…a4cc` |
| Attack tx | `0x72f8dd2bcfe2c9fbf0d933678170417802ac8a0d8995ff9a56bfbabe3aa712d6` |
| Loss | **≈976.975 WBNB (~$283K)** |
| Bug class | `× 10⁹` decimal scaling on raw V1 balance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SHIDO_exp2* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SHIDO_exp2" (rewrite)

`claimTokens` pays `rawV1 × 10⁹` V2. 39 WBNB buys 10.44e18 raw V1 (thin pool) → lock → claim 1.0437e28 V2 → sell into deep V2 pool → **≈976.975 WBNB**. Same incident as `SHIDO_exp`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-SHIDO_exp2` forks BSC at block **29,365,171**:

- PoC: 40 WBNB flash → 39 WBNB buys V1 → lock + claim → **≈976.975 WBNB** (tx `0x72f8dd2b…12d6`).
- Registry notes: bug class "token-migration decimal-scaling error".
