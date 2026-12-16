# 2025-07 — BIFKN314 (ERC-314) pair (Avalanche): `flashSwap()` sends assets out and invokes the caller callback **before any reserve/repayment check**, while `getReserves()` re-reads the live contract balance — dust `addLiquidity` inside the callback mints pool-dominating LP shares: 91.15 AVAX

**Incident summary:** `BIFKN314Mintable` (`0x5B5913EeC2031c9D8383e3afCfd269217E481ce1`, Avalanche, solc v0.8.20, optimizer 500 runs) is an ERC-314-style native/token pair that bundles a Uniswap-V2-like constant-product pool with a built-in **flash swap**: `flashSwap()` sends AVAX and the pair token to the caller and invokes its callback — **before any reserve/repayment validation**. Its `getReserves()` re-reads the **live contract balance**: `totalNative = address(this).balance; totalNativeFees = accruedNativeTradingFees + accruedNativeFactoryFees; … amountNative = totalNative − totalNativeFees; amountToken = totalToken − totalTokenFees;`. So inside the callback, while the flash-borrowed assets are out, `addLiquidity` recomputes `nativeReserve` from the depleted balance and a **dust** deposit of AVAX + pair token (0.0929 AVAX) is priced as if it were a huge share of the pool — minting pool-dominating LP shares (incorrect order of operations / price manipulation / state update / cross-function reentrancy).

Attack (Avalanche, block **66,181,042**, **2025-07**, tx `0xab813aeecd174d51a9f6d7d0eb9b323bccedba6c5cce0e965781a08f3473dbd5`; attacker EOA `0x13459bC2Db6053524881415321667d5E16F5F15C`, contract `0x346a89F7f5B42b67fc66eF4B3fb816a2a8BCe552`; 1,000 WAVAX Aave flash):
1. calls `flashSwap()`, taking the pool's AVAX and token out;
2. in the callback calls `addLiquidity` with dust → recomputed reserve makes the dust worth dominant LP shares;
3. repays the flash swap, then withdraws with the inflated LP;
4. attacker 0 → **91.148601593744546787 AVAX (~$2,422.73)**.

**Loss: +91.1486 AVAX (~$2,422.73).** Bug class: **ERC-314 flash-swap executes the callback before reserve/repayment validation and `getReserves()` re-reads the live balance**.

| Field | Value |
|---|---|
| Date | 2025-07 (block **66,181,042**) |
| Chain / block | Avalanche |
| Vulnerable contract | `BIFKN314Mintable` `0x5B5913EeC2031c9D8383e3afCfd269217E481ce1` (v0.8.20) |
| Attacker | EOA `0x13459bC2…F15C` / contract `0x346a89F7…e552` |
| Attack tx | `0xab813aeecd174d51a9f6d7d0eb9b323bccedba6c5cce0e965781a08f3473dbd5` |
| Loss | **+91.1486 AVAX (~$2,422.73)** |
| Bug class | Flash-swap reserve snapshot inflation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-AvaxBIFKNPair_exp/AvaxBIFKNPair_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "AvaxBIFKNPair_exp" (rewrite)

`flashSwap` → callback `addLiquidity(dust)` on depleted balances → dominant LP shares → repay → withdraw → 91.15 AVAX.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-AvaxBIFKNPair_exp` forks Avalanche at block **66,181,042**:

- PoC: **91.148601593744546787 AVAX** profit, 1,000 WAVAX Aave flash (tx `0xab813aee…dbd5`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/oracle/price-manipulation · vuln/logic/state-update · vuln/reentrancy/cross-function`.
