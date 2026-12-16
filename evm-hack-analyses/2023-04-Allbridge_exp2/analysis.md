# 2023-04 — Allbridge (variant 2): `Pool.withdraw()` computes one `amountSP` then subtracts it from **both** `tokenBalance` and `vUsdBalance` — with the pool flash-unbalanced so `vUsdBalance ≫ tokenBalance`, the LP is paid out the larger side: +549,889.57 BUSD

**Incident summary:** **Allbridge Core** `Pool` (`0x179aaD597399B9ae078acFE2B746C09117799ca0`, BUSD pool; second pool `0xB19Cd6AB3890f18B662904fd7a40C003703d2554`, router `Bridge` `0x7E6c2522fEE4E74A0182B9C6159048361BC3260A`, Solidity v0.8.9, optimizer 200 runs) uses a Curve-style StableSwap with two internal reserves: `tokenBalance` (real stablecoin in 3-decimal "system precision") and `vUsdBalance` (virtual USD accounting). The flaw is in **`Pool.withdraw()`**: it burns the LP, asks `_preWithdrawSwap()` for a single `amountSP`, then **subtracts that same `amountSP` from BOTH `tokenBalance` and `vUsdBalance`** and pays the user `fromSystemPrecision(amountSP)` of the **real** token. This symmetric removal is only fair when the pool is balanced; the attacker first **deliberately unbalances** the pool so `vUsdBalance ≫ tokenBalance`, then withdraws — `_preWithdrawSwap` keys the payout off the *larger* side, so the attacker is paid a `tokenBalance`-denominated amount far exceeding its share.

Attack (BSC, block **26,982,067**, 1 April 2023, reference tx `0x7ff1364c3b3b296b411965339ed956da5d17058f3164425ce800d64f1aef8210`; PancakeSwap BUSD/USDT pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` flash loan 7.5M BUSD): one atomic transaction — borrow 7.5M BUSD, imbalance the pool, withdraw the LP against the skewed reserves, unwind, repay; leaves **+549,889.57 BUSD**.

**Loss: ~$549,890 in this PoC run (549,889.57 BUSD); the real-world Allbridge incident totalled ~$573K across the BUSD and USDT pools.** Bug class: **broken StableSwap invariant — `withdraw()` removes equal `D`-shares from both reserves while the pool is artificially imbalanced, letting an LP redeem far more real token than its share is worth**.

| Field | Value |
|---|---|
| Date | April 1, 2023 (fork block **26,982,067**) |
| Chain / block | BSC |
| Vulnerable contract | Allbridge `Pool` `0x179aaD597399B9ae078acFE2B746C09117799ca0` (v0.8.9, opt 200) — `withdraw()` |
| Second pool drained | USDT pool `0xB19Cd6AB3890f18B662904fd7a40C003703d2554` |
| Router | `Bridge` `0x7E6c2522fEE4E74A0182B9C6159048361BC3260A` |
| Flash-loan source | PancakeSwap BUSD/USDT pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` |
| Attack tx | `0x7ff1364c3b3b296b411965339ed956da5d17058f3164425ce800d64f1aef8210` |
| Loss | **+549,889.57 BUSD (~$573K real total)** |
| Bug class | Symmetric `amountSP` burn in `withdraw()` on an imbalanced pool |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Allbridge_exp2* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Allbridge_exp2" (rewrite)

`withdraw()` computes `amountSP = _preWithdrawSwap(tokenShare, vUsdShare)` and subtracts it from both balances. Unbalancing the pool so `vUsdBalance ≫ tokenBalance` makes `amountSP` track the vUSD side, so the LP receives a much larger real-token payout. 7.5M BUSD flash from PancakeSwap (BUSD/USDT pair); net **+549,889.57 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-Allbridge_exp2` forks BSC at block **26,982,067**:

- PoC: 7.5M BUSD flash → imbalance → `withdraw()` symmetric `amountSP` → **+549,889.57 BUSD** (tx `0x7ff1364c…8210`).
- Registry notes: Solidity v0.8.9 optimizer 200; bug class "broken StableSwap invariant".
