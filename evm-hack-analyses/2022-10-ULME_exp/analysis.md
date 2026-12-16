# 2022-10 — ULME (UniverseGoldMountain): permissionless `buyMiner()` spends any user's pre-approved USDT via `transferFrom(user, …)` — 250,817.77 USDT pulled from ~100 holders, attacker nets ~45,735–50,617 USDT

**Incident summary:** **`UniverseGoldMountain`** (ULME token, `0xAE975a25646E6eB859615d0A147B909c13D31FEd`, Solidity v0.5.16, optimizer enabled, 999999 runs, OpenZeppelin v2.x base) exposes **`buyMiner()`** — an "invest in a miner" function that is **open to anyone** and takes a `user` address whose **USDT allowance to the ULME token** it then spends via **`transferFrom(user, …)`**. Nothing checks that `msg.sender == user` or that the caller holds the user's approval: the contract simply pulls USDT from whichever approved holder it is passed. ~100 presale buyers had granted ULME an **unlimited USDT allowance** (e.g. `0x4A005e5E40Ce2B827C873cA37af77e6873e37203`, who alone lost 168,374 USDT).

Attack (BSC, fork block **22,476,695**, 24–25 October 2022; tx `0xdb9a13bc970b97824e082782e838bdff0b76b30d268f1d66aac507f1d43ff4ed`; EOA `0x056c20ab7e25e4dd7e49568f964d98e415da63d3`, contract `0x8523c7661850d0da4d86587ce9674da23369ff26`):
1. the attacker contract calls **`buyMiner(victimUser, …)`** for each of the ~100 approved holders, making the token execute **`USDT.transferFrom(victim, attacker-side, amount)`** for their full allowance;
2. the purchased ULME is then sold into the **USDT/ULME PancakeSwap pair** `0xf18e5EC98541D073dAA0864232B9398fa183e0d4` (with a self-sandwich to capture the price impact);
3. a zero-capital ~$1M-flash-loan (original) / single flash-loaned-manipulation round-trip leaves the attacker **+45,734.71 USDT** in the `ULME_exp` reproduction and **~50,616.98 USDT** in the `ULME_exp2` reproduction — **250,817.77 USDT drained from 100 approved holders** (the `ULME_exp` header cites "~$250,818 of victim USDT pulled in this replay").

The registry carries **two entries for the same incident** (`2022-10-ULME_exp` and `2022-10-ULME_exp2`, same tx, slightly different accounting: 45,734.71 vs 50,616.98 USDT net profit; dates 24 vs 25 Oct 2022); this file covers both. **Loss: 250,817.77 USDT drained from 100 approved holders.** Bug class: **missing authorization on a third-party-funded swap (`transferFrom(user, …)` without the caller being `user` or holding `user`'s approval) — allowance abuse / unauthorized spending**.

| Field | Value |
|---|---|
| Date | 24–25 October 2022 (fork block **22,476,695**) |
| Chain / block | BSC |
| Vulnerable contract | `UniverseGoldMountain` / ULME `0xAE975a25646E6eB859615d0A147B909c13D31FEd` (v0.5.16, optimizer 999999) — permissionless `buyMiner()` |
| Victim pool | USDT/ULME PancakeSwap pair `0xf18e5EC98541D073dAA0864232B9398fa183e0d4` |
| Victims | ~100 holders with unlimited USDT allowance (e.g. `0x4A005e5E40Ce2B827C873cA37af77e6873e37203` lost 168,374 USDT) |
| Attacker | EOA `0x056c20ab7e25e4dd7e49568f964d98e415da63d3`; contract `0x8523c7661850d0da4d86587ce9674da23369ff26` |
| Attack tx | `0xdb9a13bc970b97824e082782e838bdff0b76b30d268f1d66aac507f1d43ff4ed` |
| Loss | **250,817.77 USDT** drained; attacker net ~45,734.71 (exp) / ~50,616.98 (exp2) USDT |
| Bug class | Missing access control on a token-spending function (arbitrary `transferFrom` of third-party allowances) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ULME_exp* / *ULME_exp2* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up for the two registry entries (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ULME_exp" and "ULME_exp2" (rewrite)

The `UniverseGoldMountain` (ULME) token's **`buyMiner()`** lets a caller name an arbitrary `user` and then spend that user's **USDT allowance** via `transferFrom(user, …)` — no check that the caller is `user` or authorized. ~100 addresses that bought the presale had approved ULME for unlimited USDT (one holder `0x4A005e5E…7203` lost 168,374 USDT). The attacker loops `buyMiner()` over the approved list, pulls **250,817.77 USDT** in total, buys ULME, sells it into the USDT/ULME pair `0xf18e5EC9…e0d4` (self-sandwiching to recover value from the price impact), and profits with no capital of their own — **+45,734.71 USDT** in the single-transaction `ULME_exp` replay; **~+50,616.98 USDT** in the `ULME_exp2` replay (residual stayed in the ULME/pool round-trip). Registry entries: same tx, `2022-10-ULME_exp` dated 24 Oct 2022, `2022-10-ULME_exp2` dated 25 Oct 2022.

---

## Addendum — the registry reproduction in numbers

The registry entries `2022-10-ULME_exp` and `2022-10-ULME_exp2` fork BSC at block **22,476,695**:

- PoC: `buyMiner()` called for ~100 approved users → **250,817.77 USDT** pulled; ULME sold into pair `0xf18e…e0d4` → attacker nets **45,734.71 USDT** (`exp`) / **50,616.98 USDT** (`exp2`); tx `0xdb9a13bc…f4ed`.
- Registry notes: Solidity v0.5.16, optimizer 999999 runs; bug class "missing access control on a token-spending function (arbitrary `transferFrom` of third-party allowances)".
