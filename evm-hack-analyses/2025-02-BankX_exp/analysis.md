# 2025-02 — BankX Router (BSC): `swapXSDForETH` pulls **`amountInMax` XSD** (not the quoted amount), swaps WETH out, unwraps, and does **`safeTransferETH` to `msg.sender` *before* `burnpoolXSD(amountInMax/10)`** — a contract attacker re-enters on `receive()` while `pid_controller.pricecheck` is still `true` (set only after the outer body): 7 BNB

**Incident summary:** BankX's **`Router`** (`0xaadae9117df8b5d584378a41a105cc4862a16e99`, BSC; XSD/WETH pool `0x8a4e0e2a778df8ce4ea5d5108fffe690cc9ae07a`; token **XSD** `0x39400e67820c88a9d67f4f9c1fbf86f3d688e9f6`). **`swapXSDForETH`** pulls `amountInMax` XSD into the pool (not the quoted amount), swaps WETH out, unwraps, and **`safeTransferETH`s to `msg.sender` before `burnpoolXSD(amountInMax/10)`**. A contract attacker reenters on `receive()` while `pid_controller` still has `pricecheck = true` (setPriceCheck runs only after the outer body), performing additional swaps against a desynced pool and burning large XSD from the pool balance. Bug class: ETH refund before XSD burn + full `amountInMax` transfer (reentrancy/single-function).

Attack (BSC, block **46,433,152** (fork **46,433,151**), **Feb 8, 2025**, tx `0xe808330b8ddc2f7c6164743c210c9e1975de87c1949c6353d98f2d39e4dde182` (ETH tx `0xcec09176…`, Optimism included); attacker EOA `0x867aa2a2667060096d0f108ddfa3367caca9fd34`, contract `0xab50cfdab8484e15fee82852c08eec135ac00e4c`):
1. `priceCheck()` → wait `block_delay` (2); a probe / warm-up;
2. calls `swapXSDForETH` and reenters from `receive()` (`reenterCount = 2`), exploiting the pre-burn ETH transfer;
3. **7 BNB** out (5 primary + 2 reentered) in the PoC; **~$43K** across BSC + ETH + Optimism.

**Loss: ~$43K (7 BNB PoC).** Bug class: **ET: refund before XSD burn + full `amountInMax` transfer**.

| Field | Value |
|---|---|
| Date | Feb 8, 2025 (block **46,433,152**) |
| Chain / block | BSC (also ETH, Optimism) |
| Vulnerable contract | BankX `Router` `0xaadae9117df8b5d584378a41a105cc4862a16e99` |
| Pool | XSD/WETH `0x8a4e0e2a778df8ce4ea5d5108fffe690cc9ae07a` |
| Token | XSD `0x39400e67820c88a9d67f4f9c1fbf86f3d688e9f6` |
| Attacker | EOA `0x867aa2a2…fd34` / contract `0xab50cfda…0e4c` |
| Attack tx | `0xe808330b8ddc2f7c6164743c210c9e1975de87c1949c6353d98f2d39e4dde182` |
| Loss | **~$43K (7 BNB PoC)** |
| Bug class | Reentrancy in `swapXSDForETH` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-BankX_exp/BankX_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BankX_exp" (rewrite)

`priceCheck()` → wait `block_delay` → reentrant `swapXSDForETH` on `receive()` → 7 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-BankX_exp` forks BSC at block **46,433,151**:

- PoC: 5 primary + 2 reentered BNB (`reenterCount = 2`); **7 BNB** (tx `0xe808330b…e182`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/incorrect-state-transition`.
