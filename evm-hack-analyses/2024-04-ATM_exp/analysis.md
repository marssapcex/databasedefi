# 2024-04 — ATM (BSC): a **direct `transfer` to the pair counts as a "sell"** and triggers `distributeCurrency()`, which market-sells the contract's own accumulated ATM with **`amountOutMin = 0`** and swaps the WBNB "rewards" into USDT also un-slipped — skew the pool with a flash loan, transfer+`skim` in a ~35-iteration loop and sandwich the contract's forced selling: 217.96 WBNB

**Incident summary:** **`ATM`** (`0xa5957E0E2565dc93880da7be32AbCBdF55788888`, BSC, Solidity **v0.8.17**, optimizer 1, 1 decimal) is a tax token that on every *sell* takes a 3% fee into its own balance and runs **`distributeCurrency()`** (Token.sol:1102), which sells the contract's accumulated ATM into the **same pair** via `swapExactTokensForTokensSupportingFeeOnTransferTokens(amount, 0, …)` — **zero minimum output** (1196-1208) — then swaps the WBNB "rewards" share into USDT, again **`amountOutMin = 0`** (1144-1157). Two design mistakes combine: (1) **a direct ERC20 `transfer` to the pair counts as a "sell"** — the auto-swap gate in `_transfer` keys off `_swapPairList[to]` (966-981) and does not require the call to come through the router, so `ATM.transfer(pair, x)` triggers the forced dump and then `pair.skim(attacker)` returns the just-parked `x` ATM cheaply; (2) **the forced swaps are un-slipped**, so the attacker skews the pool with a flash loan and brackets the contract's WBNB→USDT reward swaps.

Attack (BSC, fork at **37,483,300**, **Apr 2024**, tx `0xee10553c26742bec9a4761fd717642d19012bab1704cbced048425070ee21a8a`; ATM/WBNB pair `0x1F5b26DCC6721c21b9c156Bf6eF68f51c0D075b7`; USDT `0x55d398326f99059fF775485246999027B3197955`; flash ~**18,993 WBNB** from Pancake V3 WBNB pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`):
1. flash-loans ~18,993 WBNB and skews the ATM/WBNB pool;
2. runs the `transfer(pair, x)` → forced `distributeCurrency()` → `skim(attacker)` loop **~35 times**, bleeding WBNB from the pair via the un-slipped forced sells and the sandwiched WBNB→USDT reward swaps;
3. repays the loan + 0.25% fee; **+217.96 WBNB (~$120K–$182K)** net.

**Loss: ~217.96 WBNB.** Bug class: **business-logic flaw — forced un-slipped AMM swaps + treating direct transfers as sells**.

| Field | Value |
|---|---|
| Date | Apr 2024 (fork **37,483,300**) |
| Chain / block | BSC |
| Vulnerable contract | `ATM` `0xa5957E0E2565dc93880da7be32AbCBdF55788888` (v0.8.17) |
| Victim pool | ATM/WBNB pair `0x1F5b26DCC6721c21b9c156Bf6eF68f51c0D075b7` |
| Attacker | PoC contract |
| Attack tx | `0xee10553c26742bec9a4761fd717642d19012bab1704cbced048425070ee21a8a` |
| Loss | **+217.96 WBNB** |
| Bug class | Un-slipped forced swap + skim |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ATM_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ATM_exp" (rewrite)

Flash ~18,993 WBNB → skew → 35× `transfer(pair)`+`skim` triggering un-slipped `distributeCurrency()` → **+217.96 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-ATM_exp` forks BSC at block **37,483,300**:

- PoC: ~35 iterations; net **+217.96 WBNB** (tx `0xee10553c…1a8a`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition`.
