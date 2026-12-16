# 2025-08 — `0x8d2e` (Base): its `uniswapV3SwapCallback(amount0Delta, amount1Delta, data)` **decodes `recipient` from attacker `data` and only checks `msg.sender == recipient`** — set recipient = yourself, token and amount from data, and it does `token.transfer(recipient, amount)` out of its own balance: 40,000 USDC

**Incident summary:** `0x8d2Ef0d39A438C3601112AE21701819E13c41288` (Base, unverified, PUSH0 ⇒ Solidity ≥ 0.8.20; Ownable, with an allowlist mapping in slot 6 and a max approval to a router on init) is a trading/router contract exposing a Uniswap-V3-style **`uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes data)`** (selector `0xfa461e33`) — the vulnerable entry point. A correct callback must verify `msg.sender` is the legitimate pool. **This one checks only `require(msg.sender == recipient)`, where `recipient` is decoded straight out of the attacker-supplied `data`** — set `recipient = attacker`, the check passes — and then executes `IERC20(token).transfer(recipient, amount)` with `token`/`recipient` from `data` and `amount` from `amount0Delta`, all fully attacker-controlled, **from the contract's own balance**. Missing access control / broken logic on an external callback.

Attack (Base, block **34,459,414** (forked at 34,459,413), **2025-08-20**, tx `0x6be0c4b5414883a933639c136971026977df4737b061f864a4a04e4bd7f07106`; attacker EOA `0x4efd5f0749b1b91afdcd2ecf464210db733150e0`, contract `0x2a59ac31c58327efcbf83cc5a52fae1b24a81440`):
1. calls the victim's `uniswapV3SwapCallback(40,000e6, 0, abi.encode(USDC, attacker))`;
2. the contract checks `msg.sender == recipient` (true) and sends **40,000 USDC** (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) from its own balance to the attacker;
3. one unprivileged call — no flash loan, no price manipulation, no setup: **+40,000 USDC (~$40K)**.

**Loss: 40,000 USDC.** Bug class: **missing access control on an external callback / arbitrary external `transfer` of contract funds**.

| Field | Value |
|---|---|
| Date | 2025-08-20 (block **34,459,414**) |
| Chain / block | Base |
| Vulnerable contract | `0x8d2Ef0d39A438C3601112AE21701819E13c41288` (unverified) |
| Token drained | USDC on Base `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| Attacker | EOA `0x4efd5f07…50e0` / contract `0x2a59ac31…1440` |
| Attack tx | `0x6be0c4b5414883a933639c136971026977df4737b061f864a4a04e4bd7f07106` |
| Loss | **40,000 USDC (~$40K)** |
| Bug class | Permissionless `uniswapV3SwapCallback` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-0x8d2e_exp/0x8d2e_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "0x8d2e_exp" (rewrite)

Call `uniswapV3SwapCallback(40000e6, 0, abi.encode(USDC, attacker))` → `msg.sender == recipient` passes → contract transfers its 40,000 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-0x8d2e_exp` forks Base at block **34,459,413**:

- PoC: **+40,000.00 USDC** (tx `0x6be0c4b5…7106`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/broken-logic`.
