# 2022-11 — Brahma Finance (BrahTOPG) `Zapper`: `swapTarget.call(callData)` is caller-supplied, so an arbitrary call spends the approver's `uint256.max` USDC allowance — 79,679.66 USDC from one user

**Incident summary:** **Brahma Finance's `Zapper`** (`0xD248B30A3207A766d318C7A87F5Cf334A439446D`, Solidity v0.8.13, optimizer 200 runs) is a user-facing zap helper that routes swaps through an externally supplied `swapTarget` with supplied `callData`. It performs **`swapTarget.call(callData)`** with **no validation of the target or selector** — so the caller can direct the Zapper to call `USDC.transferFrom(approver, attacker, amount)` using the **pre-existing ERC-20 approvals** users had granted to the Zapper. On **November 2022** (Ethereum mainnet, fork block **15,933,794**, tx `0xeaef2831d4d6bca04e4e9035613be637ae3b0034977673c1c2f10903926f29c0`) the attacker EOA `0xA8B7e0c64Cca8c91D8eCcDAa5Cf90Bb9e6d7dC8` (PoC harness `ContractTest` `0x7FA9385b…1496`) drained **79,679.661825 USDC** from a single approver, `0xA19789f57D0E0225a82EEFF0FeCb9f3776f276a3`, who had approved the Zapper for **~`uint256.max` USDC** — the live incident totalled **≈ $80K** across affected users.

**Loss: ~$79,680 — 79,679.661825 USDC pulled from a single approver (live incident ≈ $80K).** Bug class: **arbitrary external call (`swapTarget.call(callData)`) abusing pre-existing ERC-20 approvals — "approval drain via untrusted call target"**. Same family as Rabby SwapRouter (Oct 2022), Transit Swap (Oct 2022), Polymesh/Polynomial Zaps and MEV-router drains: the zap must validate `swapTarget` against an allowlist and restrict the selector.

| Field | Value |
|---|---|
| Date | Nov 2022 (fork block **15,933,794**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Zapper` `0xD248B30A3207A766d318C7A87F5Cf334A439446D` (v0.8.13, optimizer 200) — arbitrary `swapTarget.call` |
| Victim (approver) | `0xA19789f57D0E0225a82EEFF0FeCb9f3776f276a3` (approved Zapper for ~`uint256.max` USDC) |
| Attacker | EOA `0xA8B7e0c64Cca8c91D8eCcDAa5Cf90Bb9e6d7dC8` (per post-mortem); reproduced as `ContractTest` `0x7FA9385b…1496` |
| Attack tx | `0xeaef2831d4d6bca04e4e9035613be637ae3b0034977673c1c2f10903926f29c0` |
| Loss | **~$79,680** — 79,679.661825 USDC (live ≈ $80K across users) |
| Bug class | Arbitrary external call (`swapTarget.call(callData)`) abusing pre-existing ERC-20 approvals |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BrahTOPG_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BrahTOPG_exp" (rewrite)

`Zapper` performs `swapTarget.call(callData)` with **attacker-controlled `swapTarget` and `callData`** — no allowlist, no selector restriction. Since users had approved the Zapper for unlimited USDC (to make the Zapper's own `transferFrom` work), the attacker encodes a `transferFrom(approver, attacker, allowance)` call and points `swapTarget` at USDC: the Zapper executes it as an arbitrary external call with its own authority, moving **79,679.66 USDC** from the approver's balance.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-BrahTOPG_exp` forks Ethereum at block **15,933,794**:

- PoC: `Zapper` `0xD248…446D` → `swapTarget = USDC` with `callData = transferFrom(0xA197…76a3, attacker, 79,679.661825e6)` → **79,679.661825 USDC** out (tx `0xeaef2831…29c0`).
- Registry notes: Solidity v0.8.13 optimizer 200 runs; bug class "arbitrary external call (`swapTarget.call(callData)`) abusing pre-existing ERC20 approvals".
