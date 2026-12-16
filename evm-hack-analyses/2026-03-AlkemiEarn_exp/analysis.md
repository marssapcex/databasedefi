# 2026-03 — AlkemiEarn: AlkemiEarn Exploit — Self-Liquidation Storage-Aliasing Collateral Duplication

**Incident summary:** AlkemiEarn is a Compound-style money market (a hard fork of Compound v1 era code). Its liquidateBorrow (AlkemiEarnPublic.sol:3444) lets a liquidator repay an underwater borrow and seize the borrower's collateral. It loads two Balance storage references: When targetAccount == msg.sender and assetCollateral == assetBorrow, both references point to the very same storage slot. The function then: 1. computes target.new = current − seized (subtract the seized collateral from the borrower), 2. computes liquidator.new = current + seized (add the seized collateral to the liquidator), 3. writes target first, then writes liquidator last — so the liquidator write overwrites the target write. Net effect on that single aliased slot: current + seized instead of current. The collateral that should have been *moved* from borrower to liquidator is instead created out of thin air: the attacker keeps their original 50 ETH supply *and* gains the 43.49 ETH "seized" amount. The attacker funded the position with a 51 WETH Balancer flash loan, supplied 50 ETH, borrowed 39.5 ETH, self-liquidated to inflate th

**Loss: 43.4540 ETH (~$43.45k+ at the time) drained from the AlkemiEarn WETH market.** Bug class: **vuln/logic/incorrect-order-of-operations · vuln/logic/state-update**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork at 24,626,978 (attack block 24,626,979) / 2026-03-10 |
| Chain / block | Ethereum mainnet / fork at 24,626,978 (attack block 24,626,979) / 2026-03-10 |
| Vulnerable contract | AlkemiEarnPublic implementation — 0x85a948fd70b2b415bda93324581fb5fff1293df7, reached via the proxy 0x4822D9172e5b76b9Db37B75f5552F9988F98a888 |
| Victim / pool | AlkemiEarn lending pool (AlkemiWETH market, token 0x8125afd067094cD573255f82795339b9fe2A40ab) |
| Attacker | 0x0ed1c01b8420a965d7bd2374db02896464c91cd7 |
| Attacker contract | 0xE408b52AEfB27A2FB4f1cD760A76DAa4BF23794B |
| Attack tx | 0xa17001eb39f867b8bed850de9107018a2d2503f95f15e4dceb7d68fff5ef6d9d |
| Loss | 43.4540 ETH (~$43.45k+ at the time) drained from the AlkemiEarn WETH market |
| Bug class | vuln/logic/incorrect-order-of-operations · vuln/logic/state-update |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-AlkemiEarn_exp/AlkemiEarn_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-AlkemiEarn_exp" (rewrite)

AlkemiEarn is a Compound-style money market (a hard fork of Compound v1 era code). Its liquidateBorrow (AlkemiEarnPublic.sol:3444) lets a liquidator repay an underwater borrow and seize the borrower's collateral. It loads two Balance storage references: When targetAccount == msg.sender and assetCollateral == assetBorrow, both references point to the very same storage slot. The function then: 1. computes target.new = current − seized (subtract the seized collateral from the borrower), 2. computes liquidator.new = current + seized (add the seized collateral to the liquidator), 3. writes target first, then writes liquidator last — so the liquidator write overwrites the target write. Net effect on that single aliased slot: current + seized instead of current. The collateral that should have been *moved* from borrower to liquidator is instead created out of thin air: the attacker keeps their original 50 ETH supply *and* gains the 43.49 ETH "seized" amount. The attacker funded the position with a 51 WETH Balancer flash loan, supplied 50 ETH, borrowed 39.5 ETH, self-liquidated to inflate th

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-AlkemiEarn_exp`: loss 43.4540 ETH (~$43.45k+ at the time) drained from the AlkemiEarn WETH market; date Ethereum mainnet / fork at 24,626,978 (attack block 24,626,979) / 2026-03-10.
- Registry classes: `vuln/logic/incorrect-order-of-operations · vuln/logic/state-update`.
