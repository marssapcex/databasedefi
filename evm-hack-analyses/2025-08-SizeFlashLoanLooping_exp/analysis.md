# 2025-08 — Size Credit FlashLoanLoopingV1_7 (ETH): public `loopPositionWithFlashLoan` passes attacker-controlled `router` + `data` straight into `_swapGenericRoute`'s `router.call(data)` with `msg.sender` = the periphery — spend a victim's standing PT approval: 540.58 PT-wstUSR (~$533)

**Incident summary:** `FlashLoanLoopingV1_7` (`0x4b356Dc596dd508836bd9e8FE5aCad81F8Cf9019`, Ethereum, Solidity 0.8.23, Ownable zap) lets a user flash-loan from Aave, swap into collateral, deposit and borrow in one atomic op via public `loopPositionWithFlashLoan(LoopParamsV1_7)` → `POOL.flashLoan(address(this), …)` → `executeOperation` runs the user-supplied `swapParamsArray` through `DexSwap._swap(...)`. Size supports 1inch, Uniswap, Unoswap, Pendle routes and a catch-all **`GenericRoute`** — and `_swapGenericRoute` performs an **unvalidated `(bool ok,) = router.call(data)` with the periphery itself as `msg.sender`**, with both `router` and `data` from the caller (unsafe external call / missing validation / missing auth).

Attack (Ethereum mainnet, block **23,146,022**, **2025-08-19**, tx `0x63aaa5a9fc87ce419c8b1711effee34e2c726b3ee2c2d28f64b963408d6ea8d3`; attacker EOA `0x326dc2FF9045AE79Ca3E395D584d3b56aF1F310e`, contract `0x977E8f1C4e3a05BE213D62428AFC2891Aeb9F4e3`; victim `0xaC47E…210d` held 540.576557 PT-wstUSR-25SEP2025 (`0x23E60d…21066`) and had granted the periphery an allowance):
1. calls `loopPositionWithFlashLoan` with a `GenericRoute` swap param whose `router` = PT-wstUSR token and `data` = `transferFrom(victim, attacker, 540.576557e18)` (flash amount 0);
2. the periphery is the approved spender and executes the call;
3. steals **540.576557 PT-wstUSR-25SEP2025 (~$533)** — no role, no collateral, fully permissionless against any outstanding allowance.

**Loss: ~$533 (540.58 PT-wstUSR).** Bug class: **public `loopPositionWithFlashLoan` passes attacker-controlled `router` + `data` into `_swapGenericRoute``.

| Field | Value |
|---|---|
| Date | 2025-08-19 (block **23,146,022**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `FlashLoanLoopingV1_7` `0x4b356Dc596dd508836bd9e8FE5aCad81F8Cf9019` (0.8.23) |
| Attacker | EOA `0x326dc2FF…310e` / contract `0x977E8f1C…F4e3` |
| Attack tx | `0x63aaa5a9fc87ce419c8b1711effee34e2c726b3ee2c2d28f64b963408d6ea8d3` |
| Loss | **540.576557 PT-wstUSR (~$533)** |
| Bug class | GenericRoute arbitrary call |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-SizeFlashLoanLooping_exp/SizeFlashLoanLooping_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "SizeFlashLoanLooping_exp" (rewrite)

`loopPositionWithFlashLoan` GenericRoute → `router.call(transferFrom(victim, attacker, 540.58))` → steals PT-wstUSR.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-SizeFlashLoanLooping_exp` forks Ethereum at block **23,146,022**:

- PoC: **540.576557 PT-wstUSR (~$533)** (tx `0x63aaa5a9…a8d3`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/logic/missing-validation · vuln/access-control/missing-auth`.
