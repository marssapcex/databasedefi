# 2024-07 — SmartBank (BSC): every price is computed live from the bank's **own balances** (`balanceOf(this)`) — flash 56K BUSD, push the SBT spot price sky-high, take a USDT loan against the inflated SBT collateral: 56,470 BUSD

**Incident summary:** **`Smart_Bank`** (`0x2b45DD1d909c01aAd96fa6b67108D691B432f351`, BSC, Solidity v0.8.18, optimizer 200) runs a tiny in-house "DeFi bank": users can buy/sell its **SBT** token (`0x94441698165fB7e132e207800B3eA57E34c93a72`) and take USDT loans against SBT collateral. Every price it uses is computed **live from its own balances** — a self-referential spot-price oracle with no external source and no TWAP; a swap moves the internal price which is of course the same value used to value collateral. Manipulating the internal price with the bank's own trading functions inflates the collateral value of SBT arbitrarily, allowing a catastrophic under-collateralized loan.

Attack (BSC, block **40,378,159** (fork = 40,378,160 − 1), **2024-07-11**, tx `0x9a8c4c4edb7a76ecfa935780124c409f83a08d15c560bb67302182f8969be20d`; attacker EOA `0x3026c464d3bd6ef0ced0d49e80f171b58176ce32`, contract `0x88f9e1799465655f0dd206093dbd08922a1d9e28`; flash source PancakeSwap V3 BUSD pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`, funding only):
1. flash-loans **BUSD** (the reserve) and uses it to push the SBT internal spot price up;
2. the inflated price values the attacker's SBT collateral at a much larger USDT amount;
3. borrows out the bank's entire **USDT/BUSD reserve**: **56,471.21** final balance, **≈56,470.21 net** after a 1 BUSD seed.

**Loss: ~56,470 BUSD.** Bug class: **internal spot-price oracle manipulation → catastrophic under-collateralized loan**.

| Field | Value |
|---|---|
| Date | 2024-07-11 (block **40,378,159**) |
| Chain / block | BSC |
| Vulnerable contract | `Smart_Bank` `0x2b45DD1d909c01aAd96fa6b67108D691B432f351` (v0.8.18) |
| Priced token | SBT `0x94441698165fB7e132e207800B3eA57E34c93a72` |
| Flash source | PancakeSwap V3 BUSD pool `0x36696169…2050` |
| Attacker | EOA `0x3026c464…ce32` / contract `0x88f9e179…9e28` |
| Attack tx | `0x9a8c4c4edb7a76ecfa935780124c409f83a08d15c560bb67302182f8969be20d` |
| Loss | **~56,470 BUSD** |
| Bug class | Self-referential spot oracle |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SBT_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SBT_exp" (rewrite)

Internal balance-based price → flash BUSD → pump SBT spot price → borrow full USDT/BUSD reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-SBT_exp` forks BSC at block **40,378,159**:

- PoC: final balance 56,471.21 BUSD; net **≈56,470.21** (tx `0x9a8c4c4e…e20d`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
