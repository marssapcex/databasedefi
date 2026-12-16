# 2023-08 — Zunami UZD: `MIMCurveStakeDao.totalHoldings()` values the strategy's **own donatable SDT balance** via SushiSwap `getAmountsOut` — donate 55,981.93 SDT, drain the SDT/WETH pair to 63.68 SDT so the quote reads 12.6M USDT, `cacheAssetPrice()` lifts `lpPrice` 0.9126 → 3.1652 (3.47×), dump UZD: 1,152.91 WETH + 1,275.24 USDT (~$2.1M)

**Incident summary:** **UZD** (`0xb40b6608B2743E691C9B54DdBDEe7bf03cd79f1c`) is a rebasing stablecoin whose price `lpPrice()` = total USD holdings / supply. One underlying strategy, **`MIMCurveStakeDao`** (`0x9848EDb097Bee96459dFf7609fb582b80A8F8EfD`), values its accrued **SDT rewards** by asking a **SushiSwap router for a spot quote** — `getAmountsOut(amountIn, [SDT, WETH, USDT])` — and the `amountIn` it prices **includes the strategy's own SDT token balance** (CurveStakeDaoStratBase.sol:283-285). Both inputs are attacker-controllable: (1) anyone can `SDT.transfer(strategy, X)` and have it counted as value; (2) the SDT→WETH leg is a spot AMM quote whose reserves can be skewed in the same transaction.

Attack (Ethereum mainnet, fork block **17,908,949**, **13 August 2023**, tx `0x0788ba222970c7c68a738b0e08fb197e669e61f9b226ceec4cab9b85abe8cceb`; attacker EOA `0x5f4c21c9bb73c8b4a296cc256c0cde324db146df`, contract `0xa21a2b59d80dc42d332f778cbb9ea127100e5d75`; Zunami main `0x2ffCC661…14ce`):
1. buys **55,981.93 SDT** cheaply from a Curve ETH/SDT pool, **donates all of it** to `MIMCurveStakeDao`;
2. **drains the Sushi SDT/WETH pool** of SDT (swap 10,000 WETH in, leaving 63.68 SDT) — `totalHoldings()` now prices the donated SDT at **12,645,055.77 USDT**;
3. permissionless **`UZD.cacheAssetPrice()`** rebase lifts `lpPrice` **0.9126 → 3.1652 (3.47×)**; attacker UZD balance **4,873,316.59 → 16,902,957.77 UZD**;
4. dumps the over-valued UZD into the Curve UZD pools, unwinds SDT, repays flash loans → **1,152.91 WETH + 1,275.24 USDT (~$2.1M)**.

**Loss: ~$2.1M.** Bug class: **manipulable spot-price valuation inside `totalHoldings()` + donatable reward balance → rebase-price inflation**.

| Field | Value |
|---|---|
| Date | August 13, 2023 (fork block **17,908,949**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `MIMCurveStakeDao` `0x9848EDb097Bee96459dFf7609fb582b80A8F8EfD` |
| Victim token | UZD `0xb40b6608B2743E691C9B54DdBDEe7bf03cd79f1c` (priced from `0x2ffCC661…14ce`) |
| Attacker | EOA `0x5f4c21c9…46df` / contract `0xa21a2b59…5d75` |
| Attack tx | `0x0788ba222970c7c68a738b0e08fb197e669e61f9b226ceec4cab9b85abe8cceb` |
| Loss | **1,152.91 WETH + 1,275.24 USDT (~$2.1M)** |
| Bug class | SDT donation + spot `getAmountsOut` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Zunami_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Zunami_exp" (rewrite)

Donate 55,981.93 SDT + thin Sushi pair → quote 12.6M USDT → `lpPrice` 0.9126 → 3.1652 → UZD 4.87M → 16.9M → dump → **1,152.91 WETH + 1,275.24 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-Zunami_exp` forks Ethereum at block **17,908,949**:

- PoC: WETH after **1,152.91**, USDT after **1,275.24** (tx `0x0788ba22…cceb`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
