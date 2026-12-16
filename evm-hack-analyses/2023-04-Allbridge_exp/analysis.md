# 2023-04 — Allbridge: LP shares are minted against a balanced pool but redeemed against a self-imbalanced one — `Bridge.swap` pushes vUSD between pools permissionlessly; deposit 5M BUSD + 2M BSC-USD balanced, imbalance BUSD pool, withdraw 4,831,554 BUSD and repeat mirrored — +549,874.39 BUSD

**Incident summary:** **Allbridge**'s stable pools — BUSD pool `0x179aaD597399B9ae078acFE2B746C09117799ca0` and BSC-USD pool `0xB19Cd6AB3890f18B662904fd7a40C003703d2554` (Solidity v0.8.9, optimizer 200 runs), router `Bridge` `0x7E6c2522fEE4E74A0182B9C6159048361BC3260A` — track two internal balances per pool: a real-token `tokenBalance` and a synthetic **`vUsdBalance`**. LP shares are minted on `deposit()` from the increase in the StableSwap invariant `D` — but **anyone can push vUSD between the two pools permissionlessly** via `Bridge.swap` (`swapToVUsd` on the input pool, `swapFromVUsd` on the output). These move `tokenBalance` and `vUsdBalance` in a way that lets an LP deposit into a *balanced* pool but **withdraw against a self-imbalanced** one.

Attack (BSC, block **26,982,067**, 1 Apr 2023, tx `0x7ff1364c3b3b296b411965339ed956da5d17058f3164425ce800d64f1aef8210`; 7.5M BUSD flash loan; EOA `0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38`, PoC `Exploit` `0x5615dEB7…b72f`):
1. becomes a **~47% LP** of the BUSD pool (deposits 5M BUSD) and a **~50% LP** of the BSC-USD pool (deposits 2M BSC-USD) while both pools are balanced;
2. **imbalances the BUSD pool** by bridge-swapping ~495,784 BSC-USD → BUSD — pumps `vUsdBalance` up and drains `tokenBalance` down;
3. **withdraws the BUSD LP** against the lop-sided reserves, pulling **4,831,554 BUSD** for a 5,000,000 BUSD deposit, plus the 490,849 BUSD already received in step 2;
4. repeats mirrored on the BSC-USD pool: a tiny 40,000-BUSD swap now yields **789,632 BSC-USD** out, then withdraws that LP for another **1,996,431 BSC-USD**;
5. unwinds residual BSC-USD → BUSD on an unrelated low-slippage pool, repays the 7.5M loan (+0.3% fee), keeps **+549,874.39 BUSD**.

**Loss: ~$549,874 (549,874.39 BUSD net).** Bug class: **StableSwap LP-share mispricing — deposit into a balanced pool, withdraw against a self-imbalanced pool**.

| Field | Value |
|---|---|
| Date | 2023-04-01 (block **26,982,067**) |
| Chain / block | BSC |
| Vulnerable contracts | Allbridge `Pool` BUSD `0x179aaD59…9ca0`; BSC-USD pool `0xB19Cd6AB3890f18B662904fd7a40C003703d2554` (v0.8.9, opt 200) |
| Router / entry | Allbridge `Bridge` `0x7E6c2522fEE4E74A0182B9C6159048361BC3260A` |
| Flash loan | 7.5M BUSD |
| Attacker EOA / contract | `0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38` / `0x5615dEB7…b72f` |
| Attack tx | `0x7ff1364c3b3b296b411965339ed956da5d17058f3164425ce800d64f1aef8210` |
| Loss | **~$549,874 (549,874.39 BUSD)** |
| Bug class | StableSwap LP mispricing via self-imbalanced pools |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Allbridge_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Allbridge_exp" (rewrite)

Allbridge pools hold `tokenBalance` and synthetic `vUsdBalance`; `deposit` mints LP off invariant `D`, while `Bridge.swap` (`swapToVUsd`/`swapFromVUsd`) lets anyone shift vUSD between pools, unbalancing them. With 7.5M BUSD flash, the attacker takes ~47%/50% LP positions while balanced, imbalances each pool, then withdraws: 4,831,554 BUSD from the BUSD pool, 789,632 + 1,996,431 BSC-USD mirrored. Net **549,874.39 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-Allbridge_exp` forks BSC at block **26,982,067** (the companion `2023-04-Allbridge_exp2` entry is the same incident, framed around `Pool.withdraw()`'s symmetric `amountSP` removal; same txs, ~$573K pool total):

- PoC: 7.5M BUSD flash → deposit 5M BUSD + 2M BSC-USD → bridge-imbalance → withdraw → **+549,874.39 BUSD** (tx `0x7ff1364c…8210`).
- Registry notes: classes `vuln/logic/price-calculation · vuln/defi/slippage`.
