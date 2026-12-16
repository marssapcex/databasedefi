# 2023-06 — Vortex DEPUSDT / LEVUSDC: the inherited `CurveSwap.approveToken(token, spender, amount)` is **public** — call `approveToken(USDT, attacker, max)` on the market proxy and `transferFrom` its whole balance: 69,961.51 USDT + 36,142.02 USDC (~$106K)

**Incident summary:** The Vortex lending markets (`DepErc20` for USDT, `LevErc20` for USDC) inherit a Curve-swap helper `CurveSwap` exposing `function approveToken(address token, address spender, uint _amount) public returns (bool) { IERC20(token).safeApprove(spender, _amount); return true; }` (lines 60-63) — **`public`, no `onlyAdmin`, all parameters attacker-controlled**. Because the market proxy contract holds the protocol's underlying cash (real USDT/USDC), an attacker just calls `approveToken(USDT, attacker, type(uint256).max)` on the proxy, then `USDT.transferFrom(proxy, attacker, proxy.balanceOf())`.

Attack (Ethereum mainnet, fork at block **17,484,161**, 16 June 2023; DEPUSDT proxy `0x7b190a928Aa76EeCE5Cb3E0f6b3BdB24fcDd9b4f` → impl `0x94290106D2A32Bc89BE9f1c3a3f3394F64578AA6`; LEVUSDC proxy `0x2a2b195558cF89AA617979ce28880BbF7e17bc45` → impl `0x27C55a6bd85e79C70C9B2CAA003D55A2EcE01565`; impl v0.8.15 opt 200; txs `0xf0a13b445674094c455de9e947a25bade75cac9f5176695fca418898ea25742f` (DEPUSDT) and `0x800a5b3178f680feebb81af69bd3dff791b886d4ce31615e601f2bb1f543bb2e` (LEVUSDC)):
1. `proxy.approveToken(USDT, attacker, type(uint256).max)` — the **proxy approves the attacker** to spend its USDT;
2. `USDT.transferFrom(proxy, attacker, proxy.balanceOf())` — pulls the entire **69,961.509697 USDT**;
3. repeat on the USDC market — **36,142.023929 USDC** (with a one-block `vm.roll` so the second `safeApprove` starts from zero allowance);
4. no flash loan, no capital — total **~$106,103**.

**Loss: ~$106K (69,961.51 USDT + 36,142.02 USDC).** Bug class: **missing access control — `public` token-approval helper callable by anyone, with attacker-controlled token and spender**.

| Field | Value |
|---|---|
| Date | June 16, 2023 (fork at block **17,484,161**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `CurveSwap.approveToken()`, inherited by `DepErc20` `0x94290106…8AA6` / `LevErc20` `0x27C55a6b…1565` (v0.8.15, opt 200) |
| Market proxies | DEPUSDT `0x7b190a92…9b4f`; LEVUSDC `0x2a2b1955…bc45` |
| Underlying drained | USDT `0xdAC17F95…1ec7`, USDC `0xA0b86991…6eB48` |
| Attack txs | `0xf0a13b44…742f`; `0x800a5b31…bb2e` |
| Loss | **69,961.51 USDT + 36,142.02 USDC (~$106K)** |
| Bug class | Public `approveToken()` drains market reserves |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DEPUSDT_LEVUSDC_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Numen Cyber writeup)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DEPUSDT_LEVUSDC_exp" (rewrite)

`approveToken(token, spender, amount)` is public. `approveToken(USDT, attacker, max)` → `transferFrom` whole balance; same for USDC. No flash loan: **69,961.51 USDT + 36,142.02 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-DEPUSDT_LEVUSDC_exp` forks Ethereum at block **17,484,161**:

- PoC: `approveToken` ×2 → `transferFrom` ×2 → **~$106,103** (txs `0xf0a13b44…`, `0x800a5b31…`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/missing-allowance`.
