# 2023-03 — DBW Finance: `getStaticIncome()` sizes dividends by the pledgor's share of total pledged LP with no per-identity limit — 18 CREATE2 `miniProxy` clones each pledge the same LP, claim twice, redeem, and return it: +21,699.52 USDT

**Incident summary:** **DBW** (`0xBF5BAea5113e9EB7009a6680747F2c7569dfC2D6`, proxy; impl `0xb9EA86Ca6EE0b2f4030c26aB54b6C5eb62d5C629`) pays "static income" (dividends) to users who pledge PancakeSwap **DBW/USDT LP** (`0x69D415FBdcD962D96257056f7fE382e432A3b540`). The payout `getStaticIncome()` is sized by the pledgor's **share of total pledged LP** — and the accounting does **not** stop a pledgor from claiming, redeeming, and re-pledging the *same* LP under a *new* identity. Combined with a 2-day lock that is only enforced by timestamp (the PoC warps it), the same LP can be counted many times.

Attack (BSC, fork block **26,745,691**, 24 Mar 2023, tx `0x3b472f87431a52082bae7d8524b4e0af3cf930a105646259e1249f2218525607`):
1. flash-loans USDT from 4 DODO pools + a PancakeSwap pair (nested flash loans; DODO1 939,443.17 USDT, PancakeSwap 3,037,214.23 USDT) to amass a war chest;
2. buys DBW and **adds liquidity**, obtaining a large DBW/USDT LP position (initial reserves 1,086,839.16 DBW / 645,228.12 USDT);
3. **loops 18 times**: CREATE2-deploys a `miniProxy` clone, transfers the **entire** LP balance to it, and the clone (via `delegatecall` to `claimRewardImpl`) runs `getStaticIncome` → `pledge_lp` → warp +2 days (bypass lock) → `getStaticIncome` → `redemption_lp` → returns the LP;
4. removes liquidity, sells the accumulated DBW reward → USDT, repays the flash loans; keeps **+21,699.52 USDT**.

The 18 clones executed 36 `getStaticIncome` claims and 18 `pledge_lp`s, each harvesting the dividend that should only have been payable once per unit of LP.

**Loss: +21,699.52 USDT attacker profit.** Bug class: **business-logic flaw — dividend rewards computed from the pledgor's LP-share percentage without preventing repeated claiming after transferring the same LP to fresh identities**.

| Field | Value |
|---|---|
| Date | March 24, 2023 (fork block **26,745,691**) |
| Chain / block | BSC |
| Vulnerable contract | DBW proxy `0xBF5BAea5113e9EB7009a6680747F2c7569dfC2D6` (impl `0xb9EA86Ca…C629`) — `getStaticIncome()`/`pledge_lp()`/`redemption_lp()` |
| Victim pool | DBW/USDT pair `0x69D415FBdcD962D96257056f7fE382e432A3b540`; protocol dividend reserve |
| Flash sources | 4 DODO pools + PancakeSwap pair (3,037,214.23 USDT) |
| Attack tx | `0x3b472f87431a52082bae7d8524b4e0af3cf930a105646259e1249f2218525607` |
| Loss | **+21,699.52 USDT** |
| Bug class | Repeated dividend claim by moving the same LP to new clones |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DBW_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DBW_exp" (rewrite)

`getStaticIncome()` pays dividends proportional to the caller's share of pledged LP. Nothing prevents moving the same LP to a fresh identity and claiming again. 18 `miniProxy` clones each held the full LP, ran `getStaticIncome` → `pledge_lp` → (warp) → `getStaticIncome` → `redemption_lp` → returned the LP; 36 claims total. Net **+21,699.52 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-DBW_exp` forks BSC at block **26,745,691**:

- PoC: nested flash loans → buy + LP → 18 clones × (2 claims + pledge/redemption) → remove liquidity → **+21,699.52 USDT** (tx `0x3b472f87…5607`).
- Registry notes: DBW v0.8.x TransparentUpgradeableProxy; classes `vuln/logic/reward-calculation · vuln/access-control/missing-auth`.
