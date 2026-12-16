# 2022-07 — Omni Protocol: the NFT goes out to the borrower (`onERC721Received` callback) before the position is finalised, so a re-entrant borrow is cleared as bad debt and 1,300 ETH is drained

**Incident summary:** **OMNI** (a Paraspace-style NFT money market on Ethereum, in beta) let users pledge NFTs and borrow **WETH**. Its **`Pool`** implementation behind proxy `0xEBe72CDafEbc1abF26517dd64b28762DF77912a9` (impl `0x5070F878a39162Ff22fb04F52fd3C50d76758547` withdraw path / `0x46FC17Be725Ec5634e1a0efb14B5246B9e96125f` liquidation path, Solidity 0.8.10) had an **old-school reentrancy** (BlockSec) on the **`withdrawERC721` / `liquidationERC721`** paths: **an NFT is transferred to the borrower (firing `onERC721Received`) before the position's solvency/state is finalised**, letting the attacker re-enter and self-liquidate / re-supply the same NFTs at a discount. On **10 July 2022** (fork block **15,114,361**) the attacker:
- took a **1,000 WETH flash loan from Balancer** (`0xBA12222222228d8Ba445958a75a0704d566BF2C8`) and **flash-loaned 20 DOODLE from the NFTX Doodle vault** (`0x2F131C4DAd4Be81683ABb966b4DE05a549144443`, BeaconProxy), redeeming **20 Doodles NFTs** (`0x8a90CAb2b38dba80c64b7734e58Ee1dB38B8992e`);
- **deposited the Doodles as collateral** and borrowed WETH;
- during the **withdrawal (`withdrawERC721`)** the NFT transfer to the attacker fired **`onERC721Received`**; in that callback the attacker **re-supplied the same NFTs** / re-entered so that **`liquidationERC721` cleared the debt after the reentrancy point** ("the attacker used NFTs to borrow ETH. And then the debt has been cleared after the reentrancy point, making the borrowed ETH a bad debt that the attacker does not need to pay" — BlockSec);
- after the cycle, the single remaining Doodle no longer covered the debt, the system liquidated the position, and **the remaining Doodle returned to the attacker** as well.

PeckShield reported **more than 1,300 WETH ($1.4M)** stolen and **laundered through Tornado Cash**; OMNI said the protocol was in **beta**, that **no customer funds were lost** ("only internal testing funds were affected"), and suspended the protocol pending external audits. The registry's PoC (`2022-07-Omni_exp`, fork at block 15,114,361; Solc 0.8.34 test harness, live pool Solidity 0.8.10) nets **~63.26 ETH** from one replayed transaction (the live incident totalled ~1,300 ETH across multiple txs).

| Field | Value |
|---|---|
| Date | 10 July 2022 (fork block **15,114,361**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Omni `Pool` proxy `0xEBe72CDafEbc1abF26517dd64b28762DF77912a9` — impl `0x5070F878a39162Ff22fb04F52fd3C50d76758547` (withdraw) / `0x46FC17Be725Ec5634e1a0efb14B5246B9e96125f` (liquidation); `withdrawERC721` / `liquidationERC721` |
| Victim collateral | Doodles ERC-721 `0x8a90CAb2b38dba80c64b7734e58Ee1dB38B8992e` + WETH reserve borrowed from the pool |
| NFT source | NFTX Doodle vault `0x2F131C4DAd4Be81683ABb966b4DE05a549144443` (20 DOODLE flash-loaned → 20 Doodles); flash loan: Balancer Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8` (1,000 WETH) |
| Attacker | historical EOA `0x70e91D8782aa3C9F25E0bff85d68F1aa…` (registry); PoC replays from Foundry `msg.sender` |
| Attack tx | `0x264e1…` (BlockSec reference); live: 10 July 2022, multiple txs |
| Loss | **~1,300 ETH (~$1.4–1.43M)**; PoC: ≈63.26 ETH net |
| Bug class | Cross-function re-entrancy in an NFT money-market: NFT is transferred to the borrower (firing `onERC721Received`) before the position's solvency/state is finalised, letting the attacker re-supply the same NFTs and self-liquidate at a discount |

## Sources (analysis articles)

1. **BlockSec** — *Omni Protocol reentrancy via `onERC721Received`* thread, 10 July 2022 — <https://x.com/BlockSecTeam/status/1546141457933025280>
2. **DailyCoin** — *1,300 ETH Stolen from NFT Lending Platform OMNI in Re-entrancy Exploit*, 11 July 2022 — <https://dailycoin.com/1300-eth-stolen-from-nft-lending-platform-omni-in-re-entrancy-exploit/>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. BlockSec — "Omni Protocol reentrancy" thread (rewrite)

1/ Now it's safe to disclose the root cause. The attack (`0x264e1…`) on **Omni Protocol** (@ParallelFi) is due to the **old-school reentrancy of `onERC721Received`**. 2/ The vulnerable code is shown in the following. During the reentrancy, the attacker **used NFTs to borrow ETH**. And then **the debt has been cleared after the reentrancy point**, making the borrowed ETH a **bad debt that the attacker does not need to pay**.

---

## 2. DailyCoin — "1,300 ETH Stolen from NFT Lending Platform OMNI" (rewrite)

**OMNI**, an NFT finance protocol that lends crypto to users in exchange for staked NFTs, has suffered a breach leading to the theft of **1,300 ETH ($1.43 million USD)** as the hacker exploited the firm's **re-entrancy vulnerability**. On Sunday, July 10th, blockchain security company **PeckShield** reported that OMNI had suffered a re-entrancy exploit through which a hacker stole **more than 1,300 wETH ($1.4 million)**.

According to a post-mortem conducted by **BlockSec**, the hacker **deposited NFTs from the Doodles collection** in order to borrow wrapped ETH (wETH), then used the Doodles NFT acquired with the initial loan as collateral to borrow more wETH. However, **OMNI failed to identify this as a new position**, and thus allowed the hacker to **withdraw the NFTs without paying back the loan**. OMNI says the protocol is still in its beta phase and the stolen Ether was from internal testing funds; OMNI suspended its services, confirmed no customer funds were lost, and said it would resume after external security and auditing reviews.

The attacker's funds were laundered through **Tornado Cash**. Per the follow-up coverage: the attacker first deposited Doodles as collateral to lend wETH; after securing the loan they **withdrew all doodles except one**, resulting in a **callback function that cancelled the debt after the reentrancy point**, making the borrowed ETH bad debt. Once the attacker was done, the only Doodle left on the platform was no longer enough to cover the incurred debt; the system **liquidated the position**, leaving the remaining Doodle in the attacker's hands as well.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-07-Omni_exp` forks mainnet at block **15,114,361** and reproduces the cycle in one transaction:

- Flash-loans **1,000 WETH** from **Balancer** `0xBA12222222228d8Ba445958a75a0704d566BF2C8` and **20 DOODLE** from the **NFTX Doodle vault** `0x2F131C4DAd4Be81683ABb966b4DE05a549144443` → redeems **20 Doodles** (`0x8a90CAb2…992e`), supplies them to the Omni `Pool` proxy `0xEBe72CDa…12a9`, borrows WETH, and in the **`withdrawERC721` callback (`onERC721Received`)** re-enters the pool so the debt is cleared after the reentrancy point; the position is then self-liquidated at a discount — a net **≈63.26 ETH** in the single-tx PoC, standing in for the live **~1,300 ETH (~$1.4M)**.
- Live: attacker laundered via Tornado Cash; OMNI said no customer funds were affected (beta / internal testing funds); pool implementation Solidity 0.8.10 (PoC harness Solc 0.8.34).
- Registry notes: "NFT is transferred to the borrower (firing `onERC721Received`) before the position's solvency/state is finalised, letting the attacker re-supply the same NFTs and self-liquidate at a discount."
