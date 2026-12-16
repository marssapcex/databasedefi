# 2025-07 — AnyswapV4Router (ETH): `anySwapOutUnderlyingWithPermit` derives `_underlying` from `AnyswapV1ERC20(token).underlying()`, then trusts a **non-reverting `permit()`** as proof an allowance was set — deploy a fake wrapper whose `underlying()` returns WETH: the permit is a no-op and `transferFrom(victim, …)` spends the victim's standing max allowance: 200 WETH

**Incident summary:** AnyswapV4Router (`0x6b7a87899490EcE95443e979cA9485CBE7E71522`, Ethereum, `v0.8.1`, optimizer 200) is a cross-chain bridge router whose `anySwapOutUnderlyingWithPermit(from, token, to, amount, deadline, v, r, s, toChainID)` is meant to take an EIP-2612 `permit` for the *underlying* of an AnySwap wrapper and then pull it via `transferFrom`. **The flaw: the router derives `_underlying` from the caller-supplied `token` via `AnyswapV1ERC20(token).underlying()`, then unconditionally calls `IERC20(_underlying).permit(...)` and `transferFrom(_underlying, from, …)`** — it neither checks the `permit()` return value nor validates that `token` is a genuine wrapper, and a token that does not implement EIP-2612 simply reverts... or, for WETH — which has no `permit` — the call succeeds as a non-reverting no-op (unchecked return value / missing validation / missing auth).

Attack (Ethereum mainnet, fork block **23,026,899**, **2025-07-29**, tx `0xae79fdcfd7c36ed654d11b352b495340bd3cc47d0849c35ac6ffa1e4859098ec`; attacker EOA `0xC0ffeEBABE5D496B2DDE509f9fa189C25cF29671`, contract `0xE08D97e151473A848C3d9CA3f323Cb720472D015`):
1. deploys its own AnySwap-compatible token whose `underlying()` returns **WETH** and whose hooks (`depositVault`, `burn`) are no-ops returning success;
2. calls `anySwapOutUnderlyingWithPermit(from = victim, token = fakeWrapper, …, v/r/s = junk)` — the router's `permit` call on WETH is a harmless no-op, but the router proceeds to `transferFrom(WETH, victim, attacker, amount)`;
3. the victim had a standing **max WETH allowance** to the router, so the transfer succeeds: **200 WETH** (amount modelled in the PoC; the on-chain tx drained the victim with a standing max allowance).

**Loss: 200 WETH (PoC).** Bug class: **the router calls `IERC20(_underlying).permit(...)` and treats the absence of a revert as proof that an allowance was set**.

| Field | Value |
|---|---|
| Date | 2025-07-29 (fork block **23,026,899**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | AnyswapV4Router `0x6b7a87899490EcE95443e979cA9485CBE7E71522` (v0.8.1) |
| Attacker | EOA `0xC0ffeEBa…9671` / contract `0xE08D97e1…D015` |
| Attack tx | `0xae79fdcfd7c36ed654d11b352b495340bd3cc47d0849c35ac6ffa1e4859098ec` |
| Loss | **200 WETH** |
| Bug class | Permit fallback on non-permit token |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-AnyswapWETHPermit_exp/AnyswapWETHPermit_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "AnyswapWETHPermit_exp" (rewrite)

Fake wrapper with `underlying() = WETH` → `anySwapOutUnderlyingWithPermit(victim, …)` → WETH `permit` no-op → `transferFrom` victim's max allowance → 200 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-AnyswapWETHPermit_exp` forks Ethereum at block **23,026,899**:

- PoC: **200 WETH** (tx `0xae79fdcf…98ec`).
- Registry notes: classes `vuln/dependency/unchecked-return-value · vuln/logic/missing-validation · vuln/access-control/missing-auth`.
