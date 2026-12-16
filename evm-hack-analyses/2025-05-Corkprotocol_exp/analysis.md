# 2025-05 — Cork Protocol (ETH): `CorkConfig.initializeModuleCore(...)` and `issueNewDs(...)` were left **without `onlyManager`** — register a market whose RA is the legit market's DS token and whose `exchangeRateProvider` is attacker-controlled (returns 1) → mint/redeem against the fake market → redeem the real market's CT+DS for its wstETH: 3,760.88 wstETH (~$12M)

**Incident summary:** Cork Protocol lets a "Module" (a PSM + Liquidity-Vault pair) be created for a Redemption-Asset/Pegged-Asset (RA/PA) couple (e.g. RA = wstETH, PA = weETH); each epoch mints **CT** (Cover Token) and **DS** (Depeg Swap) receipt tokens, and `CT + DS` always redeems **1:1 for that market's RA** (`returnRaWithCtDs`), with the RA held in the PSM (`depositPsm`/`PsmLib.deposit`, PsmLib.sol:329-350; redeem 393-403). `ModuleCore` (`0xCCd90F6435dd78C4ECCED1FA4db0D7242548a2a9` proxy) trusts `CorkConfig` (`0xF0DA8927Df8D759d5BA6d3d714B1452135D99cFC`, core contracts_core_CorkConfig.sol) to be the gatekeeper (`onlyConfig()`), **but two governance entry points on CorkConfig were left without the `onlyManager` modifier**: `initializeModuleCore(pa, ra, initialArp, expiryInterval, exchangeRateProvider)` (:247-259) and `issueNewDs(id, ammLiquidationDeadline)` (:265-270) — missing modifier → attacker-controlled trust input (exchange-rate oracle) → cross-market RA drain.

Attack (Ethereum mainnet, block **22,581,020**, **May 28, 2025**, tx `0xfd89cdd0be468a564dd525b222b728386d7c6780cf7b2f90d2b54493be09f64d`; attacker EOA `0xEA6f30e360192bae715599E15e2F765B49E4da98`, contract `0x9af3dce0813fd7428c47f57a39da2f6dd7c9bb09`):
1. **registers a brand-new market whose RA is the *legitimate* market's DS token** (`ds2 = weETH-DS`), PA = wstETH, and **whose `exchangeRateProvider` is the attacker's own contract**, returning a rate of 1 on demand;
2. uses the AMM (`CorkHook`, Uniswap-V4 hook StableSwap) to swap a few μwstETH of fee into **3,760.88 CT (`ct2`)** of the live market — near DS expiry CT≈RA on the curve;
3. issues a DS for the attacker-controlled market and deposits/redeems against it, using the fake market's 1:1 `CT+DS → RA` redemption to convert controlled tokens into the live market's DS token (`ds2`) at the manufactured rate;
4. calls `returnRaWithCtDs` on the **real** wstETH↔weETH market (`id = 0x6b1d373b…6a9ea07a`) with the accumulated `ct2`/`ds2`, redeeming **3,760.885366 wstETH** of genuine PSM backing — net **≈3,760.881 wstETH (~$12M)**.

**Loss: ~$12M (3,760.88 wstETH).** Bug class: **missing access control → attacker-controlled trust input (exchange-rate oracle) → cross-market RA drain**.

| Field | Value |
|---|---|
| Date | May 28, 2025 (block **22,581,020**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `CorkConfig` `0xF0DA8927Df8D759d5BA6d3d714B1452135D99cFC` (v0.8.26, via_ir) |
| Victim contract | `ModuleCore` proxy `0xCCd90F6435dd78C4ECCED1FA4db0D7242548a2a9` |
| Drained market | wstETH↔weETH `id = 0x6b1d373b…6a9ea07a` |
| Attacker | EOA `0xEA6f30e3…da98` / contract `0x9af3dce0…bb09` |
| Attack tx | `0xfd89cdd0be468a564dd525b222b728386d7c6780cf7b2f90d2b54493be09f64d` |
| Loss | **≈3,760.88 wstETH (~$12M)** |
| Bug class | Unprotected module init + fake exchange rate |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-Corkprotocol_exp/Corkprotocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Corkprotocol_exp" (rewrite)

`initializeModuleCore` fake market (RA = ds2, fake rate 1) → buy 3,760.88 ct2 cheap → redeem fake CT+DS for ds2 → redeem real market for wstETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-Corkprotocol_exp` forks Ethereum at block **22,581,020**:

- PoC: 3,760.885366 wstETH unlocked; net **≈3,760.881 wstETH (~$12M)** (tx `0xfd89cdd0…f64d`).
- Registry notes: classes `vuln/access-control/missing-modifier · vuln/oracle/price-manipulation`.
