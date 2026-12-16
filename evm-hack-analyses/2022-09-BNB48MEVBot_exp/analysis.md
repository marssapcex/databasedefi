# 2022-09 — BNB48 MEV bot: an unauthenticated `pancakeCall` callback that reads `token0()`/`token1()` from `msg.sender` and sends `amount0`/`amount1` to an attacker-chosen recipient drains the bot's ~$144K inventory

**Incident summary:** The **BNB48 MEV bot** (unverified, `0x64dD59D6C7f09dc05B472ce5CB961b6E10106E1d`, BSC) is a typical arbitrage bot that consumes **PancakeSwap V2 flash swaps**. A Pancake pair's `swap()` calls `to.pancakeCall(msg.sender, amount0, amount1, data)` before checking the `k` invariant — and **`pancakeCall` must verify `msg.sender` is the exact pair it meant to borrow from, and that `sender == address(this)`**. The BNB48 bot did **neither**: it treated the callback arguments and `msg.sender` as trusted. So on **~September 2022** (fork block **21,297,409**) the PoC simply calls the bot directly:
- `pancakeCall(sender=attacker, amount0=<bot's full USDT balance>, amount1=0, data=…)` with the **recipient encoded in `data`**;
- the bot does `IPair(msg.sender).token0()` → the attacker's own test contract answers **USDT**, and the bot `USDT.transfer(recipient, amount0)` — sending its **entire 25,912.95 USDT** to the attacker;
- same for `token1()`/`amount1` (0, harmless), then the bot's "repay" leg calls a no-op `swap(0,0,…)` stub on the attacker's contract.

The bot held **25,912.95 USDT + 22,307.55 BUSD + 5,160.32 USDC + 327.93 WBNB**, and repeated the trick per asset to drain the whole inventory — **~$144K** — from the bot alone; no external pool or LP was harmed. **Loss: ~$144K (the bot's entire token inventory).** Bug class: **missing access control on a flash-swap callback (`pancakeCall`) — caller, `token` and recipient all attacker-controlled**. The fix is the canonical two-line guard: `require(msg.sender == PancakeLibrary.pairFor(factory, token0, token1))` plus `require(sender == address(this))`.

| Field | Value |
|---|---|
| Date | ~September 2022 (fork block **21,297,409**) |
| Chain / block | BSC |
| Vulnerable contract | BNB48 MEV bot (unverified) `0x64dD59D6C7f09dc05B472ce5CB961b6E10106E1d` — unprotected `pancakeCall` |
| Victim | The bot itself (held the funds); no external pool/LP harmed |
| Attacker | Original EOA `0x44A4…` (the BNB48 MEV operator's own bot was attacked; PoC uses a test EOA); PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Drained tokens | USDT `0x55d398326f99059fF775485246999027B3197955`, WBNB `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c`, BUSD `0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56`, USDC `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d` |
| Loss | **~$144K** — 25,912.95 USDT + 22,307.55 BUSD + 5,160.32 USDC + 327.93 WBNB |
| Bug class | Missing access control on a flash-swap callback (`pancakeCall`) — caller / `token` / recipient all attacker-controlled |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BNB48MEVBot_exp* reproduction, 2022-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up and PoC notes (facts, figures and addresses preserved; wording are our own).

---

## 1. DeFiHackLabs — "BNB48MEVBot_exp" (rewrite)

**Background — what a `pancakeCall` callback is.** PancakeSwap V2 supports **flash swaps**: `Pair.swap(amount0Out, amount1Out, to, data)` optimistically sends the requested output tokens to `to`, and **if `data.length > 0`** it calls **`to.pancakeCall(msg.sender, amount0, amount1, data)`** before checking the `k` invariant. The borrower is expected to use the callback to arbitrage and repay within the same call. The critical security property: **`pancakeCall` must verify that `msg.sender` is the exact pair the contract intended to borrow from** — otherwise anyone can call it with fabricated arguments. The canonical mitigation is to recompute the pair address and require it, plus `require(sender == address(this), "not self-initiated")` (the `sender` arg is who called `swap()`). **The BNB48 bot did neither.**

**The vulnerable code (reconstructed from the trace).** The bot is unverified; the execution trace pins down its behavior:

```
[39092] Bot::pancakeCall(sender=ContractTest, amount0=25912948173777791158265, amount1=0, data=…)
   ├─ ContractTest::token0()  [staticcall]      → 0x55d3…7955 (USDT)     # reads token0 FROM THE CALLER
   ├─ USDT::transfer(ContractTest, 25912948173777791158265)              # sends amount0 to recipient
   ├─ ContractTest::swap(0, 0, Bot, 0x)         [the "repay"/continue call → no-op stub]
   ├─ ContractTest::token1()  [staticcall]      → 0x55d3…7955 (USDT)     # reads token1 FROM THE CALLER
   ├─ USDT::transfer(ContractTest, 0)                                    # amount1 = 0
   └─ USDT::transfer(Bot, 0)                                             # final settle, amount = 0
```

Reconstructed behavior: no `require(msg.sender == real pair)` and no `require(sender == address(this))`; `recipient` is decoded from attacker-controlled `data`; `token0()`/`token1()` are read from `msg.sender` (the caller); `amount0`/`amount1` are attacker-chosen and transferred to the attacker. On the attacker side, the test contract's public `token0()`/`token1()` getters return whatever `_token0`/`_token1` were set to, and `swap(...)` is an empty stub, so the bot's "repay" leg does nothing. Calling `Bot.pancakeCall(address(this), USDTAmount, 0, abi.encodePacked(bytes12(0), bytes20(address(this)), bytes32(0), bytes32(0)))` sends the bot's whole USDT balance out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-BNB48MEVBot_exp` forks BSC at block **21,297,409**:

- PoC (`test/BNB48MEVBot_exp.sol`, Foundry `ContractTest` `0x7FA9…1496`, Solidity `^0.8.10`): calls **`pancakeCall`** on `0x64dD59D6…6E1d` with `amount0` = the bot's whole USDT balance (25,912.95 USDT), a `data` blob encoding the attacker as recipient, and a stub `swap()`; the bot reads `token0()` from the caller and sends the **entire 25,912.95 USDT** to the attacker — repeated for **22,307.55 BUSD**, **5,160.32 USDC** and **327.93 WBNB** (**~$144K** total inventory).
- Registry notes: bug class "missing access control on a flash-swap callback (`pancakeCall`) — caller / `token` / recipient all attacker-controlled".
