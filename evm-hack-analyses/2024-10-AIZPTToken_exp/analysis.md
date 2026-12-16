# 2024-10 — AIZPT314 (BSC): ERC-314 self-AMM `buy()` removes **2×** the bought amount from reserve — `token_amount` off the constant-product formula is split 50/50: `user_amount` to buyer and an equal `fee_amount` shipped to `feeReceiver` — so the reserve collapses twice as fast as the pricing curve assumes, and one giant buy then lets `sell()` claim the BNB: 34.89 WBNB

**Incident summary:** **`AIZPT314`** (`0xBe779D420b7D573C08EEe226B9958737b6218888`, BSC, Solidity v0.8.18, optimizer 200) is an ERC-314 "no-router AMM" token: the token *is* its own liquidity pool — reserves are `address(this).balance` (BNB) and `_balances[address(this)]`, `getReserves()` returns both (AIZPT314.sol:101-103); `receive()` calls `buy()` (204-206); `transfer` to the contract routes to sell. At the fork block it held **43.989751682608782922 BNB** and **1,619,310,758.617008133 AIZPT**. The fatal asymmetry is in `buy()` (167-183): `token_amount = (swapValue * _balances[address(this)]) / (address(this).balance)`; `user_amount = token_amount * 50 / 100`; `fee_amount = token_amount − user_amount`; `_transfer(address(this), msg.sender, user_amount)` and `_transfer(address(this), feeReceiver, fee_amount)` — **the buyer gets only half, the other half goes to a feeReceiver, but the reserve loses `token_amount`** (both halves), twice as fast as the pricing curve assumes. Collapsing the token reserve makes each subsequent `sell()` return a huge slice of the BNB balance.

Attack (BSC, block **42,846,998**, **2024-10-05** 09:33 UTC, tx `0x5e694707337cca979d18f9e45f40e81d6ca341ed342f1377f563e779a746460d`; attacker EOA `0x3026c464d3bd6ef0ced0d49e80f171b58176ce32`, contract `0x8408497c18882bfb61be9204cfff530f4ee18320`; flash source PancakeSwap V3 USDT/WBNB pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`, 8000 WBNB):
1. **buys once** for 8000 BNB → receives **805,227,658 AIZPT** while the contract's token reserve crashes from 1,619,310,758 → **8,855,441 AIZPT** (it lost 1,610,455,317 — *both* halves);
2. `sell()`s the tokens back at the skewed ratio, pulling BNB out of the contract;
3. repays the flash loan; **net +34.885643381 WBNB (~$20K)** — the 43.99 BNB it held is the prize.

**Loss: 34.88564338 WBNB (~$20K).** Bug class: **broken AMM invariant — `buy()` removes 2× the bought amount from reserve (user + equal "fee" mint) while pricing off `address(this).balance`**.

| Field | Value |
|---|---|
| Date | 2024-10-05 (block **42,846,998**) |
| Chain / block | BSC |
| Vulnerable contract | `AIZPT314` `0xBe779D420b7D573C08EEe226B9958737b6218888` (v0.8.18) |
| Victim "pool" | The token contract itself (ERC-314) |
| Flash source | V3 USDT/WBNB pool `0x36696169…2050` (8000 WBNB) |
| Attacker | EOA `0x3026c464…ce32` / contract `0x8408497c…8320` |
| Attack tx | `0x5e694707337cca979d18f9e45f40e81d6ca341ed342f1377f563e779a746460d` |
| Loss | **+34.885643381 WBNB (~$20K)** |
| Bug class | 2× reserve loss in ERC-314 `buy()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AIZPTToken_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AIZPTToken_exp" (rewrite)

Buy 8000 BNB → reserve drops by both halves → token price collapses → sell back → +34.89 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-AIZPTToken_exp` forks BSC at block **42,846,998**:

- PoC: 1,619,310,758 → 8,855,441 AIZPT reserve after one buy; net **+34.885643381 WBNB** (tx `0x5e694707…460d`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/logic/fee-calculation · vuln/defi/slippage`.
