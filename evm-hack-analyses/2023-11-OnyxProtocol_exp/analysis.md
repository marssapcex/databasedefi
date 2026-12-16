# 2023-11 — Onyx Protocol (Compound V2 fork): `oPEPE.mint(1e18 PEPE)` → `redeem(totalSupply − 2)` leaves `totalSupply = 2` wei → donate 2.52e30 PEPE straight to the cToken: `exchangeRate` hits 1.26e48 mantissa, 2 wei of oPEPE become ~$1M collateral; borrow 8 markets dry and `redeemUnderlying` the donation back: 1,156.93 WETH (~$2M)

**Incident summary:** Onyx is a near-verbatim Compound V2 fork (`OErc20Delegate` logic `0x9dcb6bc351ab416f35aeab1351776e2ad295abc4`, e.g. `oPEPE` `0x5FdBcD61bC9bd4B6D3FD1F49a5D253165Ea11750`, cToken logic v0.5.16/0.5.17; `Unitroller` `0x7D61ed92a6778f5ABf5c94085739f1EDAbec2800`; `OEther` `0x714bD9…0d79`). A cToken values collateral as `exchangeRate = (cash + totalBorrows − totalReserves) / totalSupply`; when a market is emptied to a **tiny totalSupply**, a direct `underlying.transfer(cToken, …)` donation inflates `cash` while `totalSupply` stays at a few wei, so the exchange rate explodes.

Attack (Ethereum mainnet, fork block **18,476,512**, **1 November 2023**, tx `0xf7c21600452939a81b599017ee24ee0dfd92aaaccd0a55d02819a7658a6ef635`; attacker EOA `0x085bdff2c522e8637d4154039db8746bb8642bff`, contract `0x526e8e98356194b64eae4c2d443cc8aad367336f`; Aave flash 4,000 WETH + 2 WETH premium):
1. `oPEPE.mint(1e18 PEPE)` → 5e27 oPEPE wei; `oPEPE.redeem(totalSupply − 2)` → **`totalSupply = 2` wei**;
2. **donates** `2,520,870,348,093,423,681,390,050,791,471` (~2.52e30) PEPE straight to `oPEPE` → cash ~2.52e30 vs supply 2;
3. `getAccountSnapshot` reports exchange rate **1.2604e48 mantissa** (1 oPEPE wei ≈ 1.26e30 PEPE) — 2 wei worth ~$1M+ collateral;
4. `enterMarkets([oPEPE])`, **borrows each market dry** (`borrow(getCash() − 1)`) across **oETHER, oUSDC, oUSDT, oPAXG, oDAI, oBTC, oLINK**, then `redeemUnderlying` the donated PEPE back; recycles the collateral via `liquidateBorrow(borrower, 1, oPEPE)` + precise `mint`/`redeem`;
5. swaps everything to WETH, repays the flash loan → **1,156.93 WETH (~$2M)**.

**Loss: ~$2M (1,156.93 WETH).** Bug class: **empty-market exchange-rate inflation via donation (Compound-fork `mint` 1 / `redeem` to dust + direct transfer rounding/CEI flaw)**.

| Field | Value |
|---|---|
| Date | Nov 1, 2023 (fork block **18,476,512**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `OErc20Delegate` logic `0x9dcb6bc3…abc4`; `oPEPE` `0x5FdBcD61…1750` |
| Victim markets | oETHER, oUSDC, oUSDT, oPAXG, oDAI, oBTC, oLINK (Unitroller `0x7D61ed92…2800`) |
| Attacker | EOA `0x085bdff2…2bff` / contract `0x526e8e98…336f` |
| Attack tx | `0xf7c21600452939a81b599017ee24ee0dfd92aaaccd0a55d02819a7658a6ef635` |
| Loss | **+1,156.93 WETH (~$2M)** |
| Bug class | Donation exchange-rate inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OnyxProtocol_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OnyxProtocol_exp" (rewrite)

oPEPE supply 2 + 2.52e30 donation → rate 1.26e48 → borrow 8 markets → **1,156.93 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-OnyxProtocol_exp` forks Ethereum at block **18,476,512**:

- PoC: rate `1,260,435,174,046,711,840,695,025,395,736,000,000,000,000,000,000`; net **1,156.93 WETH** (tx `0xf7c21600…f635`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/logic/price-calculation`.
