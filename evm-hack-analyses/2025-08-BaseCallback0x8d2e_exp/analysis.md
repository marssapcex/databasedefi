# 2025-08 — BaseCallback `0x8d2e…` (Base): unauthenticated `uniswapV3SwapCallback` — for `amount0Delta > 0` it decodes `(token, recipient)` from `data` and does `IERC20(token).transfer(recipient, uint256(amount0Delta))`: 40,000 USDC

**Incident summary:** Same victim/incident as `2025-08-0x8d2e_exp` (`0x8d2Ef0d39A438C3601112AE21701819E13c41288`, Base, unverified): the contract **held the USDC itself**, and its `uniswapV3SwapCallback` accepts a call from **any** `msg.sender` and, for `amount0Delta > 0`, executes: `(token, recipient) = abi.decode(data, (address, address)); IERC20(token).transfer(recipient, uint256(amount0Delta));`. Missing access control on a public callback.

Attack (Base, block **34,459,414** (fork 34,459,413), **~Aug 21, 2025**, tx `0x6be0c4b5414883a933639c136971026977df4737b061f864a4a04e4bd7f07106`; attacker EOA `0x4EfD5F0749b1b91AFDcD2ECf464210db733150e0`, contract `0x2A59Ac31C58327EFCbF83Cc5A52fAE1b24A81440`):
1. via a helper contract, calls `vuln.uniswapV3SwapCallback(40,000e6, 0, abi.encode(USDC, attacker))`;
2. the callback transfers **40,000 USDC (~$40K)** from its own balance to the attacker.

**Loss: 40,000 USDC (~$40K).** Bug class: **public `uniswapV3SwapCallback` with no pool auth — positive `amount0Delta` causes `token.transfer(recipient, amount)` using attacker-controlled `data`**.

| Field | Value |
|---|---|
| Date | ~2025-08-21 (block **34,459,414**) |
| Chain / block | Base |
| Vulnerable contract | `0x8d2Ef0d39A438C3601112AE21701819E13c41288` |
| Token | Base USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| Attacker | EOA `0x4EfD5F07…50e0` / contract `0x2A59Ac31…1440` |
| Attack tx | `0x6be0c4b5414883a933639c136971026977df4737b061f864a4a04e4bd7f07106` |
| Loss | **40,000 USDC (~$40K)** |
| Bug class | Callback auth missing |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-BaseCallback0x8d2e_exp/BaseCallback0x8d2e_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BaseCallback0x8d2e_exp" (rewrite)

`uniswapV3SwapCallback(40000e6, 0, encode(USDC, attacker))` → transfer 40,000 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-BaseCallback0x8d2e_exp` forks Base at block **34,459,413**:

- PoC: **40,000 USDC** (tx `0x6be0c4b5…7106`) — same incident as `0x8d2e_exp`.
- Registry notes: classes `vuln/access-control/missing-auth`.
