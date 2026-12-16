# 2023-02 — Revert Finance `V3Utils`: unvalidated `swapData` decodes to `(swapRouter, allowanceTarget, data)` and runs `swapRouter.call(data)` as V3Utils — set `swapRouter = USDC` and `data = transferFrom(victim, attacker, …)` to spend two users' standing approvals: 19,805.58 USDC

**Incident summary:** **`V3Utils`** (`0x531110418d8591C92e9cBBFC722Db8FFb604FAFD`, Solidity v0.8.15+commit.e14f2714, optimizer 200 runs) is Revert Finance's ownerless "stateless" Uniswap-V3 helper: users grant it ERC20 allowances so it can compound/swap/withdraw on their positions. Its public `swap(SwapParams)` dispatches via `_swap`, which decodes `swapData` into `(swapRouter, allowanceTarget, data)`, then does `tokenIn.approve(allowanceTarget, amountIn)` followed by **`swapRouter.call(data)`** — neither `swapRouter` nor `allowanceTarget` is validated against any whitelist, and `data` is opaque. The trick: the attacker sets `tokenIn` to a contract **it controls** whose `transferFrom`/`balanceOf`/`approve` are stubs returning `true`/`1` — `_prepareAdd`'s `safeTransferFrom(tokenIn, msg.sender, this, amountIn)` "succeeds" without a real deposit. Then `swapRouter = USDC` and `data = transferFrom(victim, recipient, amount)`; because **V3Utils holds the victim's existing USDC allowance**, and the call executes with **V3Utils as `msg.sender`**, USDC moves the victim's balance to the attacker's `recipient`.

Attack (Ethereum mainnet, block **16,653,389**, Feb 2023, tx `0xdaccbc437cb07427394704fbcc8366589ffccf974ec6524f3483844b043f31d5`; attacker PoC `ContractTest` `0x7FA9385b…1496`): drains **19,805.581627 USDC** from two users who had approved V3Utils (`0x067D…dd1b`, `0x4107…06b2`).

**Loss: 19,805.581627 USDC drained from two approved users.** Bug class: **trust boundary / arbitrary external call — caller-supplied `swapData` is `address.call(...)`-ed with no whitelist, while `tokenIn.approve(allowanceTarget, amountIn)` gives the arbitrary target an allowance over tokens V3Utils holds on behalf of users**.

| Field | Value |
|---|---|
| Date | Feb 2023 (block **16,653,389**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `V3Utils` `0x531110418d8591C92e9cBBFC722Db8FFb604FAFD` (v0.8.15, opt 200) |
| Victims | two holders who approved V3Utils: `0x067D…dd1b`, `0x4107…06b2` |
| Attacker contract | PoC `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (passed as `tokenIn` and used inside `swapData`) |
| Attack tx | `0xdaccbc437cb07427394704fbcc8366589ffccf974ec6524f3483844b043f31d5` |
| Loss | **19,805.581627 USDC** |
| Bug class | Arbitrary `swapRouter.call(data)` with no whitelist; victim allowance abuse |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RevertFinance_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RevertFinance_exp" (rewrite)

`V3Utils._swap` does `tokenIn.approve(allowanceTarget, amountIn)` then `swapRouter.call(data)` from `swapData`, no whitelist. The attacker set `tokenIn` to its own stub contract (fake `transferFrom` returns true), `swapRouter = USDC`, `data = transferFrom(victim, recipient, amount)`. V3Utils, as `msg.sender`, moves USDC from two approving victims: **19,805.581627 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-RevertFinance_exp` forks Ethereum at block **16,653,389**:

- PoC: fake `tokenIn` stub + `swapRouter = USDC` + `transferFrom(victim, attacker, amount)` via `_swap` → **19,805,581,627 raw (19,805.581627 USDC)** (tx `0xdaccbc43…31d5`).
- Registry notes: V3Utils v0.8.15 opt 200; classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
