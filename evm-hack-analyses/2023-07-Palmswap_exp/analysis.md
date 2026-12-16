# 2023-07 — Palmswap: permissionless `Vault.buyUSDP()` raises `poolAmount` (and thus AUM) **without minting PLP** — mint PLP at the low AUM, call `buyUSDP()` to ~double AUM and per-PLP value, redeem PLP at the inflated AUM, then `sellUSDP()` to recover capital: +901,456.59 BUSDT

**Incident summary:** Palmswap (GMX fork on BSC) prices `PLP` off the `Vault`'s **AUM** (`PlpManager.getAum`, line 209), dominated by the Vault's `poolAmount`. PLP is **minted** at `usdp * plpSupply / aum` (`_addLiquidity`, lines 371-373) and **redeemed** at `plpAmount * aum / plpSupply` (`_removeLiquidity`, line 408). The fatal property: **`Vault.buyUSDP()` increases `poolAmount` (therefore AUM) but mints USDP, not PLP** (`Vault.buyUSDP`, line 570) — so it raises the value of *every existing PLP* without issuing new PLP. At the attack block `buyUSDP`/`sellUSDP` were callable by anyone via the manager path and the PLP cooldown was effectively 0. (The verified `Vault.sol` we reviewed is the **post-incident patched** impl `0xe905…`, whose `buyUSDP()` starts with `revert("paused")` — that revert *is the fix*; the running impl was `0xEA625E24…7055`.)

Attack (BSC, block **30,248,637**, **24 July 2023**, tx `0x62dba55054fa628845fecded658ff5b1ec1c5823f1a5e0118601aa455a30eac9`; attacker EOA `0xf84efa8a9f7e68855cf17eaac9c2f97a9d131366`, contract `0x55252a6d50bfad0e5f1009541284c783686f7f25`; `PlpManager` `0x6876B9804719d8D9F5AEb6ad1322270458fA99E0`, `Vault` `0x806f709558CDBBa39699FBf323C8fDA4e364Ac7A`; Radiant flash loan of 3,000,000 BUSDT):
1. **mint PLP** at the current (low) AUM via `LiquidityEvent.purchasePlp()`;
2. call **`Vault.buyUSDP()`** directly with a large BUSDT amount — **doubles `poolAmount`/AUM** without minting PLP, raising per-PLP redemption value ~1.96×;
3. redeem the just-minted PLP via `LiquidityEvent.unstakeAndRedeemPlp()` at the inflated AUM;
4. **sell back the USDP** via `Vault.sellUSDP()`, recovering that capital; repay 3M + 2,700 premium → **+901,456.59 BUSDT**.

**Loss: ~$901,456 (901,456.59 BUSDT).** Bug class: **price/share-accounting manipulation — mint and redeem an LP share at two different per-share valuations within one transaction**.

| Field | Value |
|---|---|
| Date | July 24, 2023 (block **30,248,637**) |
| Chain / block | BSC |
| Vulnerable contracts | `PlpManager` `0x6876B9804719d8D9F5AEb6ad1322270458fA99E0` + `Vault` `0x806f709558CDBBa39699FBf323C8fDA4e364Ac7A` (v0.8.19, opt 200) |
| Victim | Palmswap PLP liquidity pool (Vault) |
| Attacker | EOA `0xf84efa8a…1366` / contract `0x55252a6d…7f25` |
| Funding | Radiant flash loan 3,000,000 BUSDT |
| Attack tx | `0x62dba55054fa628845fecded658ff5b1ec1c5823f1a5e0118601aa455a30eac9` |
| Loss | **+901,456.59 BUSDT (~$901K)** |
| Bug class | AUM inflation via permissionless `buyUSDP()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Palmswap_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Palmswap_exp" (rewrite)

Mint PLP → `buyUSDP()` doubles AUM → redeem PLP at ~1.96× → `sellUSDP()` → **+901,456.59 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Palmswap_exp` forks BSC at block **30,248,637**:

- PoC: Radiant 3M BUSDT flash → purchasePlp → buyUSDP → unstakeAndRedeemPlp → sellUSDP → **901,456.59 BUSDT** (tx `0x62dba550…eac9`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/access-control/missing-auth · vuln/arithmetic/precision-loss`.
