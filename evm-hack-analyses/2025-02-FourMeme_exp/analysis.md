# 2025-02 — Four.meme launchpad (BSC): migration calls PancakeSwap's `createAndInitializePoolIfNecessary`, which **does not re-initialize an already-initialized pool** — pre-create the meme/WBNB V3 pool and set the price → Four.meme's `addLiquidity` mints ~23.52 WBNB into the pool you priced, and the attacker swaps out: 23.43 BNB per token (~$186K across ~20 tokens)

**Incident summary:** Four.meme (`0x5c952063c7fc8610FFDB798152D69F0B9550762b` proxy, impl `0xb28723a1…`) is a "pump.fun"-style launchpad: once the bonding curve graduates (~24 BNB), the owner-only **`addLiquidity(token, sqrtPriceX96)`** calls PancakeSwap's `NonfungiblePositionManager.createAndInitializePoolIfNecessary(...)` to create the pool and set its starting price, then mints a full-range LP position with ~200M meme tokens and **~23.52 BNB**. The flaw: **PancakeSwap's helper only initializes the price if the pool doesn't exist (or price is 0)** — `if (pool == address(0)) { pool = factory.createPool(...); IPancakeV3Pool(pool).initialize(sqrtPriceX96); } else { (uint160 existing,,,,,,) = IPancakeV3Pool(pool).slot0(); … }` — so an attacker who **pre-creates the pool at a chosen price** gets Four.meme to mint its 23.52 WBNB into a pool priced by the attacker: trusted-state assumption on an external call / liquidity-migration front-run.

Attack (BSC, blocks **46,555,711 → 46,555,732**, **Feb 11, 2025**; meme token **snowboard** `0x4AbfD9a204344bd81A276C075ef89412C9FD2f64`; pool meme/WBNB 1% `0xa610cC0d657bbFe78c9D1eA638147984B2F3C05c`; pre-tx hacker create pool `0x4235b006…206dff`, Four.meme add liquidity `0xe0daa3bf…feeb5`, attack/profit tx `0x2902f93a0e0e32893b6d5c907ee7bb5dabc459093efa6dbc6e6ba49f85c27f61`; attacker EOAs `0x010Fc97…A53A`, `0x935d6cf…f4a5`, `0xf91848a…dc79`, `0x907004b…c33d`, `0x482b004…2fda`, contracts buy `0x4FdEBcA823b7886c3A69fA5fC014104F646D9591` / create-pool `0xbf26e1…686c` / swap `0x06799F7b…D051`):
1. buys the meme token on the bonding curve;
2. **creates and initializes** the V3 pool at an attacker-chosen price before Four.meme migrates;
3. Four.meme's `addLiquidity` finds the pool already initialized and adds its **23.52 WBNB** at the attacker's `sqrtPriceX96`;
4. the attacker swaps the bought tokens out at the skewed price: **≈+23.4258 BNB** on the shown token; **~$186K** across ~20 tokens.

**Loss: ~$186K.** Bug class: **trusted-state assumption on an external call — `createAndInitializePoolIfNecessary` does not re-initialize an already-initialized pool, enabling a price-setting front-run of the migration**.

| Field | Value |
|---|---|
| Date | Feb 11, 2025 (blocks **46,555,711 → 46,555,732**) |
| Chain / block | BSC |
| Vulnerable contract | Four.meme `0x5c952063c7fc8610FFDB798152D69F0B9550762b` (impl `0xb28723a1…`) |
| Pool (re)used | PancakeV3 1% `0xa610cC0d657bbFe78c9D1eA638147984B2F3C05c` |
| Token | snowboard `0x4AbfD9a204344bd81A276C075ef89412C9FD2f64` |
| Attacker | EOAs `0x010Fc97…A53A` et al.; contracts `0x4FdEBcA8…9591`, `0xbf26e1…686c`, `0x06799F7b…D051` |
| Attack tx | `0x2902f93a0e0e32893b6d5c907ee7bb5dabc459093efa6dbc6e6ba49f85c27f61` |
| Loss | **+23.4258 BNB (~$186K across ~20 tokens)** |
| Bug class | Pre-initialized pool front-run |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FourMeme_exp* reproduction, 2025-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FourMeme_exp" (rewrite)

Pre-create meme/WBNB V3 pool at attacker price → Four.meme migration adds 23.52 WBNB into it → swap out 23.43 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-FourMeme_exp` forks BSC at block **46,555,711–732**:

- PoC: 23.52 WBNB migrated liquidity; **≈+23.4258 BNB** (tx `0x2902f93a…7f61`).
- Registry notes: classes `vuln/defi/sandwich-attack · vuln/logic/incorrect-order-of-operations`.
