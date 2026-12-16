# 2025-05 — YDT Token (BSC): `proxyTransfer(sender, recipient, amount, callerModule)` authorizes by checking the **`callerModule` argument** (attacker-chosen) against the module address list and never checks `msg.sender` — pass the known `taxModule` to move the pair's YDT out, `sync()`, swap back: 41,337 USDT

**Incident summary:** `YDTMainContract` (`0x3612e4Cb34617bCac849Add27366D8D85C102eFd`, BSC, 6 decimals, OpenZeppelin ERC20 "tax token" with ReferralModule / TaxModule / DeflationModule / LiquidityModule / LPHolderTrackingModule). So modules can move YDT without re-entering the taxed path, the token exposes `proxyTransfer(address sender, address recipient, uint256 amount, address callerModule)` whose `require` checks **`address(taxModule) == callerModule || address(referralModule) == callerModule || …`** — comparing a **caller-chooses parameter** against the module list, never checking that `msg.sender` *is* one of those modules (and the module addresses are public in storage/logs). **Broken access control — caller authorization via a forgeable argument instead of `msg.sender`.**

Attack (BSC, block **50,273,545**, **2025-05-25 06:16:51 UTC**, tx from the PoC test contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; YDT/USDT PancakeSwap V2 pair `0xFd13B6E1d07bAd77Dd248780d0c3d30859585242`, tax module `0x013E29791A23020cF0621AeCe8649c38DaAE96f0`, USDT `0x55d398326f99059fF775485246999027B3197955`):
1. `proxyTransfer(pair, attacker, pairYDTBalance − 1000e6, taxModule)` — moves ~16.17M YDT out of the pair, leaving exactly **1,000 YDT**;
2. `pair.sync()` — re-pegs «squeeze» reserve0 to 1,000 YDT while reserve1 stays at ~41,365 USDT — `x·y=k` wildly skewed;
3. swaps a small slice of the stolen YDT back into the pair via the router → buys out nearly the whole USDT reserve;
4. USDT drained from pool **41,337.303225** (PoC final balance 41,363.85 incl. ~26.5 pre-existing).

**Loss: ~41,337 USDT.** Bug class: **broken access control — caller authorization via a forgeable argument instead of `msg.sender`**.

| Field | Value |
|---|---|
| Date | 2025-05-25 (block **50,273,545**) |
| Chain / block | BSC |
| Vulnerable contract | `YDTMainContract` `0x3612e4Cb34617bCac849Add27366D8D85C102eFd` |
| Victim pool | YDT/USDT pair `0xFd13B6E1d07bAd77Dd248780d0c3d30859585242` |
| Module used | taxModule `0x013E29791A23020cF0621AeCe8649c38DaAE96f0` |
| Attacker | PoC contract `0x7FA9385b…1496` |
| Attack tx | block 50,273,545 txs (pair Sync ts 1748153811) |
| Loss | **41,337.30 USDT** |
| Bug class | Forgeable `callerModule` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-YDTtoken_exp/YDTtoken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "YDTtoken_exp" (rewrite)

`proxyTransfer(pair, attacker, all−1000, taxModule)` → `sync()` → swap back → 41,337 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-YDTtoken_exp` forks BSC at block **50,273,545**:

- PoC: **41,337.303225 USDT** drained (pool reserve1 ~41,365).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/fake-account-substitution`.
