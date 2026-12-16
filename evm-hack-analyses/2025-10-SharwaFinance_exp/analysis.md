# 2025-10 — Sharwa Finance (Arbitrum): closing a margin position swaps the collateral with `amountOutMinimum = 0` and repays only whatever USDC the swap produced — flash-crash the WBTC pool first, repay 25,666 USDC on a 39,953 USDC debt: ~$146K (PoC +0.0936 WBTC per cycle)

**Incident summary:** Sharwa Finance is an on-chain margin-trading protocol on Arbitrum. A "long WBTC" position borrows USDC from the SF-LP-USDC `LiquidityPool` (`0x02434cD23972C82FbAbf610D157b41bFB45A45a3`) and swaps it for WBTC on Uniswap V3, sizing the borrow from a **quoter** (`getOutputPositionValue → quoteExactOutput`); to close, it swaps the WBTC back to USDC and repays the debt with the proceeds — but the swap is executed with **`amountOutMinimum: 0`** (`_prepareInputParams`, UniswapModuleBase.sol:131-139) and the repayment is set to exactly **whatever USDC the swap produced** (`FacadeOutput.multiSwapOutputRepay`, FacadeOutput.sol:92-103). The Chainlink feed is wired only for valuing collateral (`getPositionValue`), never to bound the actual swap. The gap between the quoted price (at open) and the executed price (at close) is exploitable (spot-price manipulation via flash loan / missing slippage).

Attack (Arbitrum One, blocks `391402008` (open) & `391402389` (close), **October 2025**, txs `0xd64729…fc89c2` and `0x9f8b48…c23ead`; attacker EOA `0xd356c82e0c85e1568641d084dbdaf76b8df96c08`, contract `0xd9ff21caeeea4329133c98a892db16b42f9baa25`; entry `TradeRouter` `0xd3fdE5AF30DA1F394d6e0D361B552648D0dff797`):
1. opens a tiny long WBTC position funded by a USDC flash loan — the protocol borrows **39,953 USDC** and buys **0.362 WBTC**; debt = 39,953 USDC;
2. in a second tx **flash-loans 37 WBTC** and dumps it into the WBTC→USDC pool, crashing the in-pool WBTC price;
3. closes the position: the protocol sells 0.362 WBTC for only **25,666 USDC** and repays only that — the debt of 39,953 is cleared with 25,666, so the pool eats the **~14,287 USDC** shortfall;
4. swaps USDC back to WBTC (reversing its own impact), repays the WBTC flash loan, keeps the residual WBTC — **+0.09359054 WBTC per cycle** (~$10.3K); total real loss **~$146K**.

**Loss: ~$146,000.** Bug class: **spot-price (AMM) manipulation via flash loan; missing slippage bound (`amountOutMinimum = 0`); debt accounting tied to manipulable swap proceeds**.

| Field | Value |
|---|---|
| Date | October 2025 (blocks **391,402,008 / 391,402,389**) |
| Chain / block | Arbitrum One |
| Vulnerable contracts | `TradeRouter` `0xd3fdE5AF30DA1F394d6e0D361B552648D0dff797`; `FacadeOutput`/`UniswapModuleBase.swapInput` (v0.8.20) |
| Victim pool | SF-LP-USDC `0x02434cD23972C82FbAbf610D157b41bFB45A45a3` |
| Attacker | EOA `0xd356c82e…6c08` / contract `0xd9ff21ca…aa25` |
| Attack txs | `0xd64729c5…fc89c2` / `0x9f8b48…c23ead` |
| Loss | **~$146,000 (PoC +0.09359054 WBTC/cycle)** |
| Bug class | Spot manipulation + zero slippage |

## Sources (analysis articles)

1. **Registry write-up** — `2025-10-SharwaFinance_exp/SharwaFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "SharwaFinance_exp" (rewrite)

Open with quoted price → flash 37 WBTC crash pool → close with `amountOutMinimum = 0` → repay 25,666 on 39,953 debt → +0.0936 WBTC/cycle, ~$146K.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-10-SharwaFinance_exp` forks Arbitrum at block **391,402,008** (open) / **391,402,389** (close):

- PoC: 39,953 USDC debt → 25,666 USDC repay → **+0.09359054 WBTC** per cycle; total ~$146K.
- Registry notes: classes `vuln/oracle/spot-price · vuln/defi/slippage`.
