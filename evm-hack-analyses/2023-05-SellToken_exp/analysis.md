# 2023-05 — SellToken: a "short" exchange that prices positions from `PancakeRouter.getAmountsOut()` — flash-pump the SELLC/WBNB pool ~2×, `ShortStart()` at the top, dump SELLC to crash the price, `withdraw()` pays out at the manipulated ratio: +3.11 WBNB per cycle

**Incident summary:** **`SellToken`** (`0x57Db19127617B77c8abd9420b5a35502b59870D6`, Solidity v0.8.19) is a self-described "decentralized short-trading exchange" with a helper vault **`Minerals`** (`0x8D190C70937493046a464440d28f126A4E42eF7f`) that actually holds tokens and executes PancakeSwap buys/sells. A user opens a short via `ShortStart()` and closes via `withdraw()`. The payout on close is computed entirely from **`PancakeRouter.getAmountsOut()`** — the **instantaneous spot price** of the token's PancakeSwap pool (`SELLC/WBNB` `0x358EfC593134f99833C66894cCeCD41F550051b6`, SELLC `0xa645995e9801F2ca6e2361eDF4c2A138362BADe4` v0.8.16). No TWAP, no oracle, no sanity bound: whatever reserves say in the current block is truth.

Attack (BSC, block **28,168,034**, ~May 2023, tx `0x7d04e953dad4c880ad72b655a9f56bc5638bf4908213ee9e74360e56fa8d7c6a`; DODO `DPPOracle` `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` flash 418.5 WBNB; PoC `SellTokenExp`):
1. **flash-borrows 418.5 WBNB**;
2. **pumps SELLC/WBNB** by swapping ~414 WBNB into SELLC, inflating SELLC's price ~2× (`setTokenPrice` snapshots the pumped price);
3. **opens a short** via `ShortStart()` at the high — the reference price is locked there, and the vault routes the user's BNB to **buy SELLC at the top**;
4. **dumps** all the bought SELLC back into the pool, crashing the price;
5. **closes the short** via `withdraw()` — `getMyShort` sees "price went down → short profited", and `Minerals` pays the attacker SELLC sized by the manipulated ratio, immediately sold for WBNB;
6. **repays** the flash loan, keeps **+3.11 WBNB** (~$1,000) per cycle (ending balance 13.11).

**Loss: ~3.11 WBNB per cycle (≈$1,000); repeated across the platform.** Bug class: **price-oracle manipulation — `Router.getAmountsOut()` instantaneous spot price used as trade price for a leveraged product**.

| Field | Value |
|---|---|
| Date | ~May 2023 (fork block **28,168,034**) |
| Chain / block | BSC |
| Vulnerable contract | `SellToken` `0x57Db19127617B77c8abd9420b5a35502b59870D6` (v0.8.19); vault `Minerals` `0x8D190C70937493046a464440d28f126A4E42eF7f` |
| Shorted token | SELLC `0xa645995e9801F2ca6e2361eDF4c2A138362BADe4` (v0.8.16) |
| Manipulated pool | SELLC/WBNB pair `0x358EfC593134f99833C66894cCeCD41F550051b6` |
| Flash source | DODO `DPPOracle` `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` (418.5 WBNB) |
| Attack tx | `0x7d04e953dad4c880ad72b655a9f56bc5638bf4908213ee9e74360e56fa8d7c6a` |
| Loss | **+3.11 WBNB per cycle (≈$1,000)** |
| Bug class | Spot-price oracle manipulation on a "short" product |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SellToken_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SellToken_exp" (rewrite)

`ShortStart`/`withdraw` price via `getAmountsOut`. Flash 418.5 WBNB → pump SELLC ~2× with ~414 WBNB → open short at top → dump SELLC → close short → **+3.11 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-SellToken_exp` forks BSC at block **28,168,034**:

- PoC: DODO 418.5 WBNB → pump → short → dump → withdraw → **+3.11 WBNB** (tx `0x7d04e953…7c6a`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/slippage`.
