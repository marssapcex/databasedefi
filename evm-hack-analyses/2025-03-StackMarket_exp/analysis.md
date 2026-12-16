# 2025-03 — StackMarket (Base): for a **graduated** account, `buy()` forwards the caller's `minTokens` straight to the V3 swap as `amountOutMinimum` — buy with `minTokens = 1, sqrtPriceLimitX96 = 0` (zero slippage) into the thin pool, then immediately sell back into the same pool: self-sandwich: 0.56 WETH

**Incident summary:** **StackMarket** (`0x555555555A4161c1C0bA310fc1c993086D3de042`, Base, Solidity `^0.8.23`, verified) is a bonding-curve launchpad: each "account" gets a `StackToken` trading on an internal `BondingCurve` (`y = A·x²/B`) until 50% of public supply is sold, then it **graduates** to a Uniswap V3 pool. **The flaw is in the graduated branch of `_buyFor`**: when `accountStates[account].graduated` is true, the contract calls `_executeUniswapSwap(token, netAmount, minTokens, recipient, sqrtPriceLimitX96)` forwarding the caller's `minTokens` straight as `amountOutMinimum` and `sqrtPriceLimitX96` as the price limit — so with `minTokens = 1` and `sqrtPriceLimitX96 = 0` slippage protection is effectively off (defi/slippage, incorrect order of operations, flash-loan).

Attack (Base, block **27,309,556**, **2025-03**, tx `0x859a266d371188807e317fc214cd0d649575019808eeaee02ae1824a4d2694e2`; attacker EOA `0x97d8170e04771826A31C4c9B81E9f9191a1C8613`, contract `0xc494dc1fe2c84cf7206562783edeeecd91c37715`):
1. borrows **26.88 WETH** from Morpho Blue;
2. buys the graduated account token through StackMarket with **`minTokens = 1` and `sqrtPriceLimitX96 = 0`** — a large market buy into a thin V3 pool that pushes the price up;
3. immediately sells **all** the acquired tokens back into the **same** V3 pool via the public Uniswap V3 router (`exactInputSingle` token→WETH) — the sell executes at the price step 2 pushed up;
4. repays Morpho; forwards the residual WETH: **+0.56 WETH** in one tx (sell inside the same `onMorphoFlashLoan` callback, so no arb bot can race it — a self-sandwich).

**Loss: 0.56 WETH.** Bug class: **caller-controlled zero slippage on a graduated-account V3 buy, then unwind at the inflated pool price**.

| Field | Value |
|---|---|
| Date | 2025-03 (block **27,309,556**) |
| Chain / block | Base |
| Vulnerable contract | StackMarket `0x555555555A4161c1C0bA310fc1c993086D3de042` (`^0.8.23`) |
| Attacker | EOA `0x97d8170e…8613` / contract `0xc494dc1f…7715` |
| Attack tx | `0x859a266d371188807e317fc214cd0d649575019808eeaee02ae1824a4d2694e2` |
| Loss | **0.56 WETH** |
| Bug class | Self-sandwich on zero-slippage `buy()` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-StackMarket_exp/StackMarket_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "StackMarket_exp" (rewrite)

26.88 WETH flash → `buy(minTokens=1, limit=0)` pumps pool → sell back via V3 router → 0.56 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-StackMarket_exp` forks Base at block **27,309,556**:

- PoC: 26.88 WETH Morpho flash; **0.56 WETH** profit (tx `0x859a266d…94e2`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/incorrect-order-of-operations · vuln/governance/flash-loan-attack`.
