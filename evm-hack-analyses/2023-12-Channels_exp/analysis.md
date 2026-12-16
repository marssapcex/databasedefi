# 2023-12 — Channels Finance (second incident): the `cCLP_BTCB_BUSD` market sat with `totalSupply = 2 wei` — mint 174.49 CLP from a 1 BTCB + 42,218.67 BUSD flash, **transfer them straight into the cToken** to explode the exchange rate to 8.725e37, then lean on a **spot-reserve LP oracle** to borrow out cBUSD and cUSDC: +1,283.97 BUSD + 3,128.84 USDC

**Incident summary:** Channels Finance (unverified Compound v2 fork on BSC) lets `cCLP_BTCB_BUSD` (`0x9379…8F4C`) take a **PancakeSwap BTCB/BUSD LP token** (`0xF45cd219aEF8618A92BAa7aD848364a158a24F33`) as collateral, priced by a custom oracle (`0x0896…cFd0`) that values the LP from its **live `getReserves()`** plus Chainlink BTCB/BUSD. Two weaknesses compose: the market was almost empty — `cTokenBalance = 2`, `totalSupply() = 2` wei — and `exchangeRate = (cash + totalBorrows − totalReserves) / totalSupply` is therefore catastrophically sensitive to `cash`.

Attack (BSC, block **34,847,596** (fork at 34,847,595), **Dec 31, 2023**, tx `0xcf729a9392b0960cd315d7d49f53640f000ca6b8a0bd91866af5821fdf36afc5`; attacker EOA `0xd227dc77561b58c5a2d2644ac0173152a1a5dc3d`, contract `0xa47b9f87173eda364c821234158dda47b03ac217`; markets `cBUSD` `0xca797539f004C0F9c206678338f820AC38466D4b` and `cUSDC` `0x33e68c922d19D74ce845546a5c12A66ea31385c4`):
1. **flash-loans** 1 BTCB + 42,218.67 BUSD from a PancakeSwap V3 pool;
2. **mints LP**: dumps them into the BTCB/BUSD V2 pair → **174.49 CLP**;
3. **donates** those 174.49 CLP directly into `cCLP_BTCB_BUSD` via plain `ERC20.transfer` — cash rises to ~174.5 LP **without minting cTokens**, so the exchange rate explodes to **8.725e37** and the attacker's pre-existing **2 wei** of cTokens now represent ~174.5 LP of collateral;
4. with that inflated collateral (and the manipulable spot-reserve LP oracle), borrows out the BUSD and USDC supply markets, repays the flash loan → **+1,283.97 BUSD + 3,128.84 USDC (≈ $4.41K)**.

**Loss: ~$4.4K (1,283.97 BUSD + 3,128.84 USDC).** Bug class: **lending-market collateral mispricing — cToken exchange-rate inflation by direct underlying donation into a near-empty market, compounded by a manipulable LP-token spot-reserve oracle**.

| Field | Value |
|---|---|
| Date | Dec 31, 2023 (block **34,847,596**) |
| Chain / block | BSC |
| Vulnerable contracts | `cBUSD` `0xca797539…6D4b`; `cUSDC` `0x33e68c92…85c4` |
| Enabling pool | BTCB/BUSD pair `0xF45cd219…4F33` |
| Attacker | EOA `0xd227dc77…dc3d` / contract `0xa47b9f87…c217` |
| Attack tx | `0xcf729a9392b0960cd315d7d49f53640f000ca6b8a0bd91866af5821fdf36afc5` |
| Loss | **+1,283.97 BUSD + 3,128.84 USDC (~$4.41K)** |
| Bug class | 2-wei market donation + LP spot-reserve oracle |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Channels_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Channels_exp" (rewrite)

1 BTCB + 42,218.67 BUSD flash → 174.49 CLP donated → rate 8.725e37 → borrow out cBUSD/cUSDC → **~$4.41K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-Channels_exp` forks BSC at block **34,847,596**:

- PoC: totalSupply 2 wei; donation 174.49 CLP; rate `8.725e37`; net **+1,283.97 BUSD + 3,128.84 USDC** (tx `0xcf729a93…afc5`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/arithmetic/rounding`.
