# 2024-10 — FireToken (ETH): on a sell, `_transfer` deletes the after-tax `sellAmount` from the **pair's** balance (`_balances[uniswapV2Pair] -= sellAmount`), credits the dead address, then calls `pair.sync()` — an uncompensated burn of one reserve side (no WETH leaves) that collapses `k` and explodes FIRE's marginal price: flash 20 WETH, loop buy→sell→raw `pair.swap()`: 8.4556 WETH

**Incident summary:** **`FireToken`** (`0x18775475f50557b96C63E8bbf7D75bFeB412082D`, Ethereum, Solidity v0.8.19, optimizer 10000; 9 decimals, 1000 supply) advertises "100% of tokens sold are transferred from the liquidity pool to the dead wallet" and implements it literally: inside `_transfer`, when a user **sells** FIRE (`to == uniswapV2Pair`), the contract takes the after-tax `sellAmount` and **deletes it from the *pair's* balance** (`_balances[uniswapV2Pair] -= sellAmount`), credits the dead address, and calls `IUniswapV2Pair(uniswapV2Pair).sync()` (FireToken.sol:266-276). That is an **uncompensated** removal of one side of the pool's reserves: the pair loses FIRE but **no WETH leaves**, and `sync()` forces it to treat the reduced FIRE balance as the real reserve — the constant product `k = reserveFIRE · reserveWETH` collapses and FIRE's marginal price explodes. (A 20%/→3% buy/sell tax, anti-bot `_maxTxAmount`/`_maxWalletSize` and an early `require(!isContract(to))` govern other paths.)

Attack (Ethereum mainnet, block **20,869,375** (fork at **20,869,374**), **Oct 2024**, tx `0xd20b3b31a682322eb0698ecd67a6d8a040ccea653ba429ec73e3584fa176ff2b`; attacker EOA `0x81f48a87ec44208c691f870b9d400d9c13111e2e`, contract `0x9776c0abe8ae3c9ca958875128f1ae1d5afafcb8`; capital: 20 WETH Aave-V3 `flashLoanSimple`, premium 0):
1. flash-borrows **20 WETH**;
2. loop: spin up a fresh `AttackerC2` holding 20 WETH that **buys** FIRE from the pair (`0xcC27779013a1ccA68D3d93c640aaC807891Fd029`), **sells** it straight back (triggering burn-from-pool + `sync()`), then does a **raw `pair.swap()`** sized from the degenerate reserves to pull out more WETH than put in;
3. each iteration ratchets the pool's FIRE reserve down (720 → 44.7 → 10.1 → … → 0); once it hits 0 the next `getAmountOut` reverts `INSUFFICIENT_LIQUIDITY` and the `try/catch` breaks the loop;
4. repays the loan; keeps **8.45557928235377 WETH (~$20K)**.

**Loss: 8.4556 WETH (~$20K).** Bug class: **broken AMM invariant via an uncompensated burn of the pool's own reserve + forced `sync()`**.

| Field | Value |
|---|---|
| Date | Oct 2024 (block **20,869,375**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `FireToken` `0x18775475f50557b96C63E8bbf7D75bFeB412082D` (v0.8.19) |
| Victim pool | FIRE/WETH pair `0xcC27779013a1ccA68D3d93c640aaC807891Fd029` |
| Flash source | Aave V3 `flashLoanSimple` (20 WETH, premium 0) |
| Attacker | EOA `0x81f48a87…1e2e` / contract `0x9776c0ab…fcb8` |
| Attack tx | `0xd20b3b31a682322eb0698ecd67a6d8a040ccea653ba429ec73e3584fa176ff2b` |
| Loss | **+8.4556 WETH (~$20K)** |
| Bug class | Burn-from-pool + `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FireToken_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FireToken_exp" (rewrite)

Sell triggers pair FIRE burn + `sync()` → loop buy/sell/raw-swap ratchets reserve to 0 → +8.46 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-FireToken_exp` forks Ethereum at block **20,869,374**:

- PoC: 20 WETH Aave flash; FIRE reserve 720 → 0; gross **+8.45557928235377 WETH** (tx `0xd20b3b31…f2b`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/slippage`.
