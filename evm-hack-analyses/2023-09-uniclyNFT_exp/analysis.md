# 2023-09 — Unicly PointFarm: MasterChef-style `deposit()` mints ERC1155 points **before** updating `user.rewardDebt` — the `onERC1155Received` callback re-enters `deposit(0,0)` and re-mints the same pending reward against the stale debt: 3,528 → 10,584 points, redeems LootRealms #4689 for free

**Incident summary:** **`PointFarm`** (`0xd3C41c85bE295607E8EA5c58487eC5894300ee67`, Solidity v0.6.12, optimizer off) is a SushiSwap MasterChef fork that pays farming rewards as an **ERC1155 "points"** token (non-transferable; only mint/burn) rather than an ERC20. Users stake a Unicly `uToken` (`uJENNY` `0xa499648fD0e80FD911972BbEb069e4c20e68bF22`, pair `0xEC5100AD159F660986E47AFa0CDa1081101b471d`) and burn points in **`PointShop.redeem()`** (`0xcDCc535503CBA9286489b338b36156b4b75008f6`) to claim NFTs. In `deposit()` (lines 1576-1593) the reward is settled by **minting an ERC1155** via `_mint(...)` → OpenZeppelin's `_doSafeTransferAcceptanceCheck` calls the recipient's **`onERC1155Received` before `user.rewardDebt` is updated**. A malicious recipient re-enters `deposit(0,0)`: each re-entry recomputes `pending = user.amount × accPointsPerShare/1e18 − user.rewardDebt` against the **still-stale `rewardDebt`**, minting the same pending reward again and again.

Attack (Ethereum mainnet, fork at **18,133,171** (attack rolled to 18,149,401), September 2023, tx `0xc42fe1ce2516e125a386d198703b2422aa0190b25ef6a7b0a1d3c6f5d199ffad`; attacker EOA `0x92cfcb70b2591ceb1e3c6d90e21e8154e7d29832`, contract `0x9d9820f10772ffcef842770b6581c07a97fed9e4`; @DecurityHQ thread):
1. stakes `uJENNY`, calls `deposit(0, 0)` → ERC1155 mint → `onERC1155Received` re-enters `deposit(0,0)` repeatedly;
2. point balance triples: 3,528 → **10,584** (3×);
3. `PointShop.redeem()` burns 10,000 points and ships **LootRealms #4689** (`0x7AFe30cB…e18d`, price 10,000 points) for free;
4. withdraws stake and swaps back (0.5 WETH in, 0.497 WETH out; net −0.00298928882 WETH in fees) — walks off with the NFT.

**Loss: 1 NFT (LootRealms #4689).** Bug class: **ERC1155 reentrancy (read-only-balance/state-update-after-callback) in a MasterChef-style reward accountant**.

| Field | Value |
|---|---|
| Date | September 2023 (fork at **18,133,171**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PointFarm` `0xd3C41c85bE295607E8EA5c58487eC5894300ee67` (v0.6.12, opt off) |
| Redemption | `PointShop` `0xcDCc535503CBA9286489b338b36156b4b75008f6` |
| uToken / pool | uJENNY `0xa499648f…bF22`; pair `0xEC5100AD…471d` |
| Stolen NFT | LootRealms `0x7AFe30cB…e18d` #4689 |
| Attacker | EOA `0x92cfcb70…9832` / contract `0x9d9820f1…f9e4` |
| Attack tx | `0xc42fe1ce2516e125a386d198703b2422aa0190b25ef6a7b0a1d3c6f5d199ffad` |
| Loss | **1 NFT (LootRealms #4689)** |
| Bug class | ERC1155 callback reentrancy re-mints points |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *uniclyNFT_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (@DecurityHQ)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "uniclyNFT_exp" (rewrite)

ERC1155 `onERC1155Received` re-enters `deposit(0,0)` before `rewardDebt` update → 3,528 → 10,584 points → redeem LootRealms #4689.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-uniclyNFT_exp` forks Ethereum at block **18,133,171**:

- PoC: 10,584 points minted vs 3,528 earned (3×); net −0.00298928882 WETH; NFT #4689 (tx `0xc42fe1ce…ffad`).
- Registry notes: classes `vuln/reentrancy/cross-function · vuln/logic/reward-calculation`.
