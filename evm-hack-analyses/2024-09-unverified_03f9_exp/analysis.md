# 2024-09 — Unverified helper `0x03F9…62c0` (ETH): a ~2.9 KB contract holding WETH exposes an unauthenticated `uniswapV3SwapCallback(int256,int256,bytes)` — it neither verifies the caller is a real Uniswap V3 pool nor that the pool is expected, and simply pays out: 0.737 WETH

**Incident summary:** `0x03F911AeDc25c770e701B8F563E8102CfACd62c0` (Ethereum mainnet, **unverified**, ≈2.9 KB) is a small helper that holds WETH and exposes an external **`uniswapV3SwapCallback(int256,int256,bytes)`** (selector `0xfa461e33`). A legitimate Uniswap V3 callback is **only ever** supposed to be invoked by the pool mid-swap, and the integrator must verify the caller is the expected pool before paying. **This contract does neither** — it pays out to the caller on any direct invocation: missing access control on a DeFi callback (unauthenticated V3 swap callback).

Attack (Ethereum mainnet, attack block **20,737,849** (fork at **20,737,848**), **Sept 12, 2024**, tx `0x1a3e9eb5e00f39e84f90ca23bd851aa194b1e7a90003e3f6b9b17bbb66dabbb9`; attacker EOA `0xf073a21f0D68aDaCfff34D5b8DF04550c944e348`, contract `0xD683B81c2608980DB90a6fD730153e04629ff1A3`):
1. calls `uniswapV3SwapCallback` directly on the victim helper with crafted deltas/data;
2. since the callback trusts the call and pays out, the contract's entire **0.737035470365687848 WETH** balance is drained to the attacker;
3. loss ~$1.7k.

**Loss: 0.7370 WETH (~$1.7K).** Bug class: **missing access control on a DeFi callback (unauthenticated Uniswap V3 `uniswapV3SwapCallback`)**.

| Field | Value |
|---|---|
| Date | Sept 12, 2024 (block **20,737,849**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `0x03F911AeDc25c770e701B8F563E8102CfACd62c0` (unverified) |
| Victim / pool | The same contract (held WETH) |
| Attacker | EOA `0xf073a21f…e348` / contract `0xD683B81c…f1A3` |
| Attack tx | `0x1a3e9eb5e00f39e84f90ca23bd851aa194b1e7a90003e3f6b9b17bbb66dabbb9` |
| Loss | **0.737035470365687848 WETH (~$1.7K)** |
| Bug class | Unauthenticated V3 callback |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *unverified_03f9_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "unverified_03f9_exp" (rewrite)

Direct `uniswapV3SwapCallback` call → contract pays out its whole WETH to caller.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-unverified_03f9_exp` forks Ethereum at block **20,737,848**:

- PoC: **0.737035470365687848 WETH** drained (tx `0x1a3e9eb5…bbb9`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
