# 2025-04 — MultiTransferSwap (ETH): `multiSwapETHForExactTokens` refunds unused `msg.value` using only the **final loop iteration's `amounts[0]`** instead of the sum of ETH actually spent across all iterations — route the last iteration through a fresh pair with a huge attacker token reserve and dust WETH: reclaim `msg.value` from the contract's own balance: 0.339 ETH

**Incident summary:** **MultiTransferSwap** (`0x6518905b5917614383E09bF9E94083f8f679aCd1`, Ethereum, `v0.6.12`, optimizer disabled, 200 runs) is a thin Uniswap-V2 wrapper letting a caller swap ETH for an *exact* amount of an output token, repeated `times` times in a single call. The author meant the contract to spend the caller's `msg.value` across iterations and refund the remainder. **The bug: `multiSwapETHForExactTokens` refunds unused `msg.value` using only the *final* loop iteration's `amounts[0]` instead of the sum of ETH actually spent across all iterations.** An attacker makes the final iteration's `amounts[0]` artificially tiny by routing through a fresh Uniswap-V2 pair seeded with a pathologically large attacker-controlled token reserve and a dust of WETH — so the refund returns nearly all the `msg.value` while the contract actually paid the ETH (incorrect order of operations / incorrect state transition / missing validation).

Attack (Ethereum mainnet, block **22,361,153**, **2025-04** (PoC fork block), tx `0xbb82787a24d9b8d1047bbc12fe5d4b8d4ad3fc3e32e997985043ec3ef6d7dffe`; attacker EOA `0x7c982E93d6B1eDE9626A84EbeafBC42e5991Dee8`, contract `0x9Fb0a31799FA1243FB53dbCC57Fd531e13753437`):
1. builds a fresh Uniswap-V2 pair + helper contract per attempt (the PoC repeats this helper construction **six times** to fully drain the victim);
2. calls `multiSwapETHForExactTokens` with the crafted path so the final `amounts[0]` is dust and the refund overpays `msg.value`;
3. drains the contract: victim holds 0.344297 ETH before, 0.005283 ETH after → **~0.339 ETH** drained; attacker net **~0.3366 ETH** after flash repayment.

**Loss: ~0.339 ETH.** Bug class: **wrong `msg.value` refund accounting — final-iteration `amounts[0]` used instead of the total spent**.

| Field | Value |
|---|---|
| Date | 2025-04 (block **22,361,153**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MultiTransferSwap `0x6518905b5917614383E09bF9E94083f8f679aCd1` (0.6.12) |
| Attacker | EOA `0x7c982E93…1Dee8` / contract `0x9Fb0a317…3437` |
| Attack tx | `0xbb82787a24d9b8d1047bbc12fe5d4b8d4ad3fc3e32e997985043ec3ef6d7dffe` |
| Loss | **~0.339 ETH (net ~0.3366 ETH)** |
| Bug class | Refund loop-accumulation bug |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-multitransferswap_exp/multitransferswap_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "multitransferswap_exp" (rewrite)

Fake pair with huge reserve makes last `amounts[0]` dust → refund overpays → repeats 6× → ~0.339 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-multitransferswap_exp` forks Ethereum at block **22,361,153**:

- PoC: victim 0.344297 → 0.005283 ETH; **~0.339 ETH** drained (tx `0xbb82787a…dffe`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/logic/incorrect-state-transition · vuln/logic/missing-validation · vuln/defi/slippage`.
