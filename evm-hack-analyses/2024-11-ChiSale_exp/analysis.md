# 2024-11 — ChiSale (ETH): the 22% "revenue share" is computed on the **full `msg.value`** even though the purchase is capped at `maxBonusThreshold` and the rest is refunded — and there is **no check `referralAddress != msg.sender`**: send ~18,457.75 ETH, name yourself referrer → 0.22 × msg.value payout, rest refunded: 5.78 ETH

**Incident summary:** **`ChiSale`** (`0x050163597D9905bA66400f7B3CA8f2ef23DF702D`, Ethereum, Solidity **v0.4.21**, optimizer off) is a 2018-era token sale for **CHI** (`0x71E1f8E809Dc8911FCAC95043bC94929a36505A5`, **0 decimals**): `TOKEN_PRICE = 0.001 ether` (1 ETH = 1000 CHI; ChiSale.sol:109), bonus tiers tracked by `tokensSold`; `REVENUE_SHARE_PERCENTAGE = 22` (115) paid to a `referralAddress` if passed. Two independent flaws compose: (1) **the 22% revenue share is computed on `msg.value`** — the *entire* ETH sent — even when most of it is immediately refunded because the purchase was capped at `maxBonusThreshold` (261-263); (2) **there is no check that `referralAddress != msg.sender`** (252 only excludes the contract's own address and zero). So an attacker sends a deliberately oversized `msg.value`, lists themselves as referrer, and the contract caps the purchase at 2,500,000 CHI (2,500 ETH), **refunds `msg.value − 2,500 ETH`**, and **pays the attacker 22% of the full `msg.value`** as revenue share: net per buy = `0.22 × msg.value − 2,500 ETH`.

Attack (Ethereum mainnet, block **21,132,838**, **Nov 7, 2024**, tx `0x586a2a4368a1a45489a8a9b4273509b524b672c33e6c544d2682771b44f05e87`; attacker EOA `0xe60329a82c5add1898ba273fc53835ac7e6fd5ca`, contract `0x931b8905C310Ab133373f50ba66FEba2793F80eA`; helper `0x83F015Cf92626fBA4368a2C8489eB01FA3e6044b` `test()` wrapper around `buy()`; flash source Balancer Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8`, 0 fee):
1. flash-borrows **25,000 WETH**;
2. calls `buy()` with `msg.value ≈ 18,457.75 ETH` and `referralAddress = self` — the contract caps the purchase, refunds the excess, and pays 22% of the full value: **+1,560.71 ETH extracted** from the contract's reserves;
3. repays the flash loan in the same tx; walks away with the **5.78078 ETH (~$16.3K)** actually sitting in the contract.

**Loss: 5.78078 ETH (~$16.3K).** Bug class: **incorrect refund/payout accounting — revenue share paid on the full `msg.value` instead of the actual purchase amount, combined with permissionless self-referral**.

| Field | Value |
|---|---|
| Date | Nov 7, 2024 (block **21,132,838**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ChiSale` `0x050163597D9905bA66400f7B3CA8f2ef23DF702D` (v0.4.21) |
| Token sold | CHI `0x71E1f8E809Dc8911FCAC95043bC94929a36505A5` (0 decimals) |
| Flash source | Balancer Vault `0xBA122222…2C8` (25,000 WETH) |
| Attacker | EOA `0xe60329a8…d5ca` / contract `0x931b8905…80eA` |
| Attack tx | `0x586a2a4368a1a45489a8a9b4273509b524b672c33e6c544d2682771b44f05e87` |
| Loss | **+5.78078 ETH (~$16.3K)** |
| Bug class | Revenue share on full `msg.value` + self-referral |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ChiSale_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ChiSale_exp" (rewrite)

Oversized `msg.value` + self-referral → 22% of full value paid, excess refunded → drain contract ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-ChiSale_exp` forks Ethereum at block **21,132,838**:

- PoC: 25,000 WETH flash; `msg.value ≈ 18,457.75 ETH`; +1,560.71 ETH per buy; net **+5.78078 ETH** (tx `0x586a2a43…5e87`).
- Registry notes: classes `vuln/logic/fee-calculation · vuln/logic/incorrect-order-of-operations · vuln/access-control/broken-logic`.
