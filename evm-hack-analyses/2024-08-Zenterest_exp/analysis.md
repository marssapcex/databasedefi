# 2024-08 — Zenterest (ETH): the oracle's read path `getUnderlyingPrice → assetPrices` returns `_prices[token].value.mantissa` and **ignores `updatedAt` entirely** — MPH frozen at its January-2023 price (~566 days stale) still counts as collateral at 30% factor: deposit 21,200 dead MPH, flash-donate 85 WHITE into `zenWHITE`, borrow out the full 89.91 WHITE

**Incident summary:** Zenterest is a **Compound v2 fork** (`Unitroller`/Comptroller `0x606246e9EF6C70DCb6CEE42136cd06D127E2B7C7`, cTokens/Comptroller v0.5.16). Its oracle **`ZenterestPriceFeed`** (`0x47D748C9BAbD5cCa642F9f98e07442C0B5b04d2f`, Solidity v0.6.12) is push-style: a reporter submits prices via `updatePrice`/`updateDelegatedPrice`, each storing an `updatedAt` timestamp in the `Price` struct (ZenterestPriceFeed.sol:14-17, 173-184) — but the **read path the Comptroller uses (`getUnderlyingPrice → assetPrices`) returns `_prices[token].value.mantissa` and completely ignores `updatedAt`** (49-58): no max-age check, no revert-on-stale. By the attack the reporter had stopped updating: at the fork block **MPH** (`0x8888801aF4d980682e47f1A9036e589479e835C5`) oracle price mantissa `944836858607953` (≈$9.45e-4), `updatedAt` 1674902100 = **2023-01-28 (~566 days stale)**, and WHITE ≈$0.0666, `updatedAt` 2023-01-13 (~581 days stale). MPH was effectively dead on the market yet was still counted at its frozen price.

Attack (Ethereum mainnet, block **20,541,640**, **2024-08-16**, tx `0xfe8bc757d87e97a5471378c90d390df47e1b29bb9fca918b94acd8ecfaadc598`):
1. acquires 23,200 MPH from a large holder;
2. deposits 21,200 MPH into `zenMPH` (`0x4dD6D5D861EDcD361455b330fa28c4C9817dA687`) as collateral — at the stale price the Comptroller credits ~$20 value → borrow limit ~$6 at a 30% collateral factor... then the flash-donation tops up cash and the borrow drains it;
3. flash-loans **85 WHITE** from the WHITE/WETH Uni-V3 pool (`0xC5c134A1f112efA96003f8559Dba6fAC0BA77692`), **donates** it into `zenWHITE` (`0xE3334e66634acF17B2b97ab560ec92D6861b25fa`) to top up borrowable cash, and borrows out the full **89.909549 WHITE**;
4. repays 85.0085 WHITE flash, keeps **+4.901049 WHITE**; the protocol is left with unbacked bad debt — **~$21,000** loss.

**Loss: ~$21,000.** Bug class: **missing oracle staleness check → collateral mispricing → undercollateralized borrow**.

| Field | Value |
|---|---|
| Date | 2024-08-16 (block **20,541,640**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ZenterestPriceFeed` `0x47D748C9BAbD5cCa642F9f98e07442C0B5b04d2f` (v0.6.12) |
| Affected markets | `zenMPH` `0x4dD6D5D8…A687`, `zenWHITE` `0xE3334e66…25fa` |
| Collateral / borrowed | MPH `0x8888…35C5` / WHITE `0x5F0E…6B44` |
| Attack tx | `0xfe8bc757d87e97a5471378c90d390df47e1b29bb9fca918b94acd8ecfaadc598` |
| Loss | **89.91 WHITE (~$21K)** |
| Bug class | Stale oracle, no staleness check |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Zenterest_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Zenterest_exp" (rewrite)

Stale MPH price still accepted → collateral → flash-donate WHITE → borrow full available cash → bad debt.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-Zenterest_exp` forks Ethereum at block **20,541,640**:

- PoC: **+89.909549** WHITE borrowed; net **+4.901049** after flash repay (tx `0xfe8bc757…c598`).
- Registry notes: classes `vuln/oracle/stale-price · vuln/oracle/missing-validation`.
