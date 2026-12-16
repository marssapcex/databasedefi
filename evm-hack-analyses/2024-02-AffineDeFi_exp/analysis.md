# 2024-02 — Affine DeFi `LidoLevV3`: its Balancer flashloan callback only checks `msg.sender == BALANCER`, and Balancer's `flashLoan` lets anyone name the recipient — call it with `userData = abi.encode(LoanType.upgrade, attacker)` and the strategy runs `_payDebtAndTransferCollateral(attacker)`, repaying its Aave debt and **transferring the entire aEthwstETH collateral**: 33.699 aEthwstETH (~$115K)

**Incident summary:** **`LidoLevV3`** (`0xcd6ca2f0d0c182C5049D9A1F65cDe51A706ae142`, Solidity v0.8.16, opt 1) is an Affine DeFi leveraged-staking strategy with an Aave v3 E-mode position: wstETH collateral (`aEthwstETH`), WETH debt at ~90% LTV (`borrowBps = 8999`), leveraged via Balancer flashloans. It uses Balancer flashloans internally to rebalance and to migrate assets on upgrade; the callback **`receiveFlashLoan`** (LidoLevV3.sol:82-107) only checks **`msg.sender == BALANCER`**. Balancer's `flashLoan` lets anyone name the recipient, so the attacker calls `Balancer.flashLoan(LidoLevV3, …)` directly with `userData = abi.encode(LoanType.upgrade, attackerAddress)` — routing the strategy into `_payDebtAndTransferCollateral(attacker)`, which (1) repays the strategy's full Aave debt with flash-loaned WETH and (2) `aToken.safeTransfer(attacker, aToken.balanceOf(this))`. The `onlyGovernance` gate on `upgradeTo` (line 306) is meaningless because the attacker never calls `upgradeTo` — `newStrategy` comes straight from attacker-controlled `userData` with no re-validation.

Attack (Ethereum, block **19,132,934**, **February 2, 2024**, tx `0x03543ef96c26d6c79ff6c24219c686ae6d0eb5453b322e54d3b6a5ce456385e5`; attacker EOA `0x09f6Be2a7D0d2789f01DDFAf04D4eAA94EfC0857`, contract `0x12d85e5869258a80D4bEbE70d176d0F58b2d68E4`):
1. flashloan 1 (`divest`) brings the position cheaply down to a known small residual;
2. flashloan 2 (`upgrade`, amount **0**) sweeps the remaining **33.699 aEthwstETH** collateral into the attacker's wallet for free;
3. net **+33.699 aEthwstETH (~$115K)** — the strategy's entire remaining Aave collateral.

**Loss: ~$115K (33.699 aEthwstETH).** Bug class: **broken flashloan-callback access control — a Balancer flashloan lets any caller reach the governance-gated `_payDebtAndTransferCollateral` path with an attacker-chosen new strategy**.

| Field | Value |
|---|---|
| Date | February 2, 2024 (block **19,132,934**) |
| Chain / block | Ethereum |
| Vulnerable contract | `LidoLevV3` `0xcd6ca2f0d0c182C5049D9A1F65cDe51A706ae142` (v0.8.16, opt 1) |
| Victim | Affine DeFi leveraged-staking strategy (Aave v3) |
| Attacker | EOA `0x09f6Be2a…0857` / contract `0x12d85e58…68E4` |
| Attack tx | `0x03543ef96c26d6c79ff6c24219c686ae6d0eb5453b322e54d3b6a5ce456385e5` |
| Loss | **+33.699 aEthwstETH (~$115K)** |
| Bug class | Permissionless Balancer callback upgrade path |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AffineDeFi_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AffineDeFi_exp" (rewrite)

Balancer `flashLoan(LidoLevV3, …, upgrade, attacker)` → `_payDebtAndTransferCollateral` → 33.699 aEthwstETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-AffineDeFi_exp` forks Ethereum at block **19,132,934**:

- PoC: two flashloans (divest + upgrade amount 0); net **+33.699 aEthwstETH** (tx `0x03543ef9…85e5`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
