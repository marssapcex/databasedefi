# 2023-06 — SHIDO `ShidoLock`: `lockTokens()` credits whatever V1 (SHIDOINU, 9-dec) balance the caller holds — no snapshot, no whitelist — and `claimTokens()` pays `raw × 10⁹` of V2 (18-dec) from a fully-funded reward wallet: buy ~10.44e18 V1 for ~39 WBNB, migrate, receive ~10.4B V2, dump: 977.07 WBNB

**Incident summary:** **`ShidoLock`** (`0xaF0CA21363219C8f3D8050E7B61Bb5f04e02F8D4`, Solidity v0.8.19, optimizer 1 run) migrates holders of old **SHIDOINU** (V1, `AntiBotLiquidityGeneratorToken` `0x733Af324146DCfe743515D8D77DC25140a07F9e0`, 9 decimals) to new **SHIDO** (V2, `StandardToken` `0xa963eE460Cf4b474c35ded8fFF91c4eC011FB640`, 18 decimals). `lockTokens()` reads the caller's **current V1 balance** and credits `userShidoV1[msg.sender]`; `claimTokens()` pays `userShidoV1[msg.sender] * 10**9` of V2 out of the **reward wallet** `0x7ef6E527969054afbc0980E00C51D2E645b4A5ef` (pre-approved `type(uint256).max`). The `×10⁹` is the correct decimal bridge — the flaw is that `lockTokens()` trusts any V1 balance the caller holds, **with no snapshot, whitelist, cap, or proof the V1 predated the migration**. V1 is still tradable in a thin pool; V2 trades in a deep one (`0x0fb0dA54b6eF183fB4b67BFe01af44e06D576Ef3`, ~1,193 WBNB).

Attack (BSC, block **29,365,171**, 23 June 2023, tx `0x72f8dd2bcfe2c9fbf0d933678170417802ac8a0d8995ff9a56bfbabe3aa712d6`; attacker EOA `0x69810917928b80636178b1bb011c746efe61770d`, contract `0xcdb3d057ca0cfdf630baf3f90e9045ddeb9ea4cc`; DODO pool `0x8191…fC1d` flash 40 WBNB):
1. **flash-borrows 40 WBNB**;
2. **buys ~10.44e18 raw SHIDOINU (V1)** for ~39 WBNB from the thin V1 pool, routing via the project's fee-free router + `addLiquidityETH` round-trip to dodge V1's fee-on-transfer;
3. **`lockTokens()`** — migrates that 10.44e18 raw V1;
4. **`claimTokens()`** — receives `10.44e18 × 1e9 = 1.0437e28` raw SHIDO V2 (~10.4 billion whole SHIDO) from the reward wallet;
5. dumps into the V2/WBNB pool: **≈977.07 WBNB net** (≈$230K) drained.

**Loss: ~977.07 WBNB net (≈$230K).** Bug class: **missing eligibility/access control on a token-migration mint (untrusted, market-buyable input drives a privileged payout)**.

| Field | Value |
|---|---|
| Date | June 23, 2023 (fork block **29,365,171**) |
| Chain / block | BSC |
| Vulnerable contract | `ShidoLock` `0xaF0CA21363219C8f3D8050E7B61Bb5f04e02F8D4` (v0.8.19 opt 1) — `lockTokens`/`claimTokens` |
| Tokens | V1 SHIDOINU `0x733Af3…F9e0` (9 dec, v0.8.4); V2 SHIDO `0xa963eE46…B640` (18 dec, v0.8.18) |
| Victim pool / wallet | SHIDO-V2/WBNB pair `0x0fb0dA54…6Ef3`; reward wallet `0x7ef6E527…A5ef` |
| Attacker | EOA `0x69810917…770d` / contract `0xcdb3d057…a4cc` |
| Attack tx | `0x72f8dd2bcfe2c9fbf0d933678170417802ac8a0d8995ff9a56bfbabe3aa712d6` |
| Loss | **≈977.07 WBNB (~$230K)** |
| Bug class | Migration mint with no eligibility check |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SHIDO_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SHIDO_exp" (rewrite)

`lockTokens` accepts any V1 balance; V1 is cheap (thin pool). Flash 40 WBNB → buy 10.44e18 V1 → lock → claim 1.0437e28 raw V2 (×10⁹) → dump → **≈977.07 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-SHIDO_exp` forks BSC at block **29,365,171**:

- PoC: DODO 40 WBNB → buy V1 → lock → claim 10.4B V2 → dump → **≈977.07 WBNB** (tx `0x72f8dd2b…12d6`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/access-control/missing-auth · vuln/data/uninitialized`.
