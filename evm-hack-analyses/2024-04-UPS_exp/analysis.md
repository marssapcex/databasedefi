# 2024-04 — UPS (UtopiaSphere, BSC): `_update` calls `_swapBurn(amount − fee)` on **every sell into the pair**, which `super._burn(pairAddress, amount)`s UPS the LP owns and `sync()`s — the pair's UPS reserve shrinks with no USDT outflow; sell-then-`skim` in a 10-iteration loop drives `reserveUPS` toward zero: 28,147 USDT

**Incident summary:** **`UPS`** (`0x3dA4828640aD831F3301A4597821Cc3461B06678`, BSC, Solidity **v0.8.25**, optimizer 200) is an ERC20Burnable/Ownable token with a custom `_update` hook implementing buy/sell tax + deflationary burn on its own Pancake pair (`pairAddress` created at construction, UPS.sol:837; token0 = UPS, token1 = USDT; a buy gate blocks buys until `canBuy` or `getPrice() > 5e14`). On **every sell into the pair** (`to == pairAddress`) the hook silently calls **`_swapBurn(amount - fee)`**, which does `super._burn(pairAddress, amount); ISwapPair(pairAddress).sync();` (UPS.sol:842-845, sell branch 893-907). That is an **uncompensated removal of the pair's UPS reserve** — the LP loses UPS but no USDT leaves, so `k` collapses and UPS becomes extremely expensive; and because the burn-and-sync is a *side effect of the transfer itself*, the attacker can sell into the pair and immediately `skim()` the freshly-credited UPS back, repeating.

Attack (BSC, block **37,680,754**, **Apr 2024**, tx `0xd03702e17171a32464ce748b8797008d59e2dbcecd3b3847d5138414566c886d`; UPS/USDT pair `0xA2633ca9Eb7465E7dB54be30f62F577f039a2984`; flash 3,500,000 USDT from Pancake V3 USDT/WBNB pool `0x4f31Fa980a675570939B737Ebdde0471a4Be40Eb`):
1. **flash-borrows 3,500,000 USDT**;
2. **donates 2,000,000 USDT** directly to the V2 pair + `sync()` — inflating the USDT reserve to 3,030,278.80 USDT;
3. **buys** ~781,100,330 UPS for 1,000,000 USDT (the only "honest" leg);
4. runs a **10-iteration `transfer UPS → pair; pair.skim(attacker)` loop** — each iteration destroys ~half the pair's remaining UPS reserve without giving up real value, driving `reserveUPS` → ~0 while `reserveUSDT` stays fixed;
5. net **+28,147.30 USDT (~$28,147)**.

**Loss: ~$28,147 USDT.** Bug class: **broken AMM invariant — protocol `_burn`s tokens directly out of the LP pair on every sell, then `sync()`s; combinable with `skim()`**.

| Field | Value |
|---|---|
| Date | Apr 2024 (block **37,680,754**) |
| Chain / block | BSC |
| Vulnerable contract | `UPS` `0x3dA4828640aD831F3301A4597821Cc3461B06678` (v0.8.25) |
| Victim pool | UPS/USDT pair `0xA2633ca9Eb7465E7dB54be30f62F577f039a2984` |
| Flash source | Pancake V3 USDT/WBNB `0x4f31Fa980a675570939B737Ebdde0471a4Be40Eb` |
| Attacker | PoC `0x7FA9385b…1496` |
| Attack tx | `0xd03702e17171a32464ce748b8797008d59e2dbcecd3b3847d5138414566c886d` |
| Loss | **+28,147.30 USDT** |
| Bug class | Sell-side `_swapBurn` + `skim` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UPS_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UPS_exp" (rewrite)

Flash 3.5M USDT → donate/sync → buy UPS → 10× (sell + `skim`) burns pair's UPS reserve → **+28,147 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-UPS_exp` forks BSC at block **37,680,754**:

- PoC: flash 3,500,000 USDT; 10 iterations; net **+28,147.30 USDT** (tx `0xd03702e1…886d`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
