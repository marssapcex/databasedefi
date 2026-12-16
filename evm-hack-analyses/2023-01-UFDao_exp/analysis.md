# 2023-01 — UF DAO (UFT): LP `totalSupply` is only 6.8 UFT against a ~90,112 USDC treasury, while `buyPublicOffer` mints UFT 1:1 with USDC — 111.62 USDC buys 94.26% of the LP and `burn` redeems 84,937.90 USDC, twice, for 90,070.59 USDC net

**Incident summary:** **UFO/UFDao** ("UF", `0x2101e0F648A2b5517FD2C5D9618582E9De7a651A`, Solidity v0.8.6, optimizer 200 runs) is a DAO-as-a-service vault: each DAO holds a treasury of tokens at its own contract address and issues an ERC-20 **LP token** (here **UFT** `0xf887A2DaC0DD432997C970BCE597A94EaD4A8c25`) whose `burn` redeems a pro-rata share of that treasury. The share is `_share = 1e18 * amount / totalSupply()` in `LP.burn`, and `Dao.burnLp` pays `share/1e18` of **every token the DAO holds**. The UFT `totalSupply` at the fork block was only **6.8 UFT** while the UF DAO held **~90,112 USDC** of treasury — "price" per UFT ≈ 13,252 USDC. But `Shop.buyPublicOffer` (`0xCA49Ec…`) is a **permissionless** swap that mints UFT ~1:1 with USDC in any amount.

Attack (BSC, block **24,705,058**, 11 Jan 2023, tx `0x933d19d7d822e84e34ca47ac733226367fbee0d9c0c89d88d431c4f99629d77a`; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`):
1. swaps 0.4 WBNB → **111.62 USDC** and calls `buyPublicOffer(UF, 111.62e18)`, minting 111.62 UFT — now 111.62 / 118.42 = **94.26%** of LP supply;
2. calls `UFT.burn(111.62e18, [USDC], [], [])` → redeems **94.26% of the DAO's entire USDC treasury = 84,937.90 USDC**;
3. repeats with **1,000 USDC**: mints 1,000 UFT (99.32% of supply), burns, redeems **6,132.69 USDC** of the residual treasury;
4. walks away with **90,070.59 USDC** (`90,070,588,320,368,098,073,575`), having paid back only ~1,111.62 USDC into the DAO — net ≈ **89,958.97 USDC** after the 111.62 seed.

**Loss: ~$90,070 USDC — 90,070.588320368098073575 USDC drained from the UF DAO treasury.** Bug class: **treasury-share mispricing — LP redemption pays a pro-rata share of the entire DAO token balance while LP `totalSupply` is arbitrarily small; a public, under-priced `buyPublicOffer` lets an attacker mint a near-100% share for a fraction of the treasury**.

| Field | Value |
|---|---|
| Date | Jan 11, 2023 (block **24,705,058**) |
| Chain / block | BSC |
| Vulnerable contract | UF DAO `0x2101e0F648A2b5517FD2C5D9618582E9De7a651A`; LP token UFT `0xf887A2DaC0DD432997C970BCE597A94EaD4A8c25` (v0.8.6, opt 200); `Shop` `0xCA49Ec…` |
| Victim pool / vault | UF DAO USDC treasury (~90,112 USDC) |
| Attacker | PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0x933d19d7d822e84e34ca47ac733226367fbee0d9c0c89d88d431c4f99629d77a` |
| Loss | **~90,070.59 USDC** |
| Bug class | Treasury-share mispricing — tiny LP supply vs full treasury redemption |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UFDao_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UFDao_exp" (rewrite)

`LP.burn` computes `_share = 1e18 * amount / totalSupply()`; `Dao.burnLp` pays `share/1e18` of every token the DAO holds. UFT supply was 6.8, treasury ~90,112 USDC. `Shop.buyPublicOffer` mints UFT 1:1 with USDC for anyone.

111.62 USDC → 111.62 UFT (94.26% of supply) → burn → 84,937.90 USDC. Then 1,000 USDC → 1,000 UFT (99.32%) → burn → 6,132.69 USDC. Total **90,070.59 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-UFDao_exp` forks BSC at block **24,705,058**:

- PoC: 0.4 WBNB → 111.62 USDC → `buyPublicOffer` → 94.26% UFT → burn 84,937.90 USDC → 1,000 USDC → 99.32% → burn 6,132.69 USDC → **90,070.59 USDC** (tx `0x933d19d7…d77a`).
- Registry notes: v0.8.6 opt 200; classes `vuln/logic/price-calculation · vuln/arithmetic/precision-loss`.
