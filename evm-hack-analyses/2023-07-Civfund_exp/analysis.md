# 2023-07 — Civfund router `0x7CAEC5E4…f826`: `uniswapV3MintCallback` trusts `msg.sender` as a V3 pool and reads `token1()` from it, pulling tokens from a `payer` decoded out of attacker-supplied `data` — fake pool + forged callback drains 31 victims' approvals across 9 tokens: ~$165K

**Incident summary:** Civfund's router **`0x7CAEC5E4a3906d0919895d113F7Ed9b3a0cbf826`** (unverified) manages Uniswap-V3 positions for users. In the standard flow, `pool.mint(...)` re-enters the router via **`uniswapV3MintCallback(amount0, amount1, data)`**, where the router pays with `transferFrom(payer, pool, amount)`. The router makes **two fatal trust assumptions**: (1) it treats `msg.sender` of the callback as a legitimate V3 pool and reads `token1()`/token addresses **from `msg.sender` itself**; (2) it pulls tokens from a **`payer` address decoded out of the attacker-supplied `data`**, using whatever allowance that payer granted the router. Neither is enforced.

Attack (Ethereum mainnet, block **17,646,142** (PoC forks 17,646,141), **8 July 2023**, tx `0xc42fc0e22a0f60cc299be80eb0c0ddce83c21c14a3dddd8430628011c3e20d6b`; attacker EOA `0xc0ccff0b981b419e6e47560c3659c5f0b00e4985`, contract `0xf466f9f431aea853040ef837626b1c59cc963ce2`):
1. deploys a contract that **pretends to be a Uniswap-V3 pool** — implements `mint(...)`, `token1()`, and callback re-entry;
2. calls the router's public entry point (selector `0x5ffe72b7`) passing its own contract as the pool → the router stores the attacker as the active pool and calls `attacker.mint(...)`;
3. from inside that fake `mint`, the attacker calls **`uniswapV3MintCallback(0, victimBalance, abi.encode(victim))`** directly;
4. the router reads `token1()` **from the attacker** (returning whatever token the victim approved) and executes `token.transferFrom(victim, attacker, victimBalance)`;
5. repeats over **31 approvers** across **9 tokens** (USDT, USDC, SHIB, BONE, WOOF, LEASH, SANI, ONE, CELL) — **≈$165K**, ~0 cost (gas only).

**Loss: ~$165K across 31 accounts.** Bug class: **untrusted-callback/arbitrary-`transferFrom` — the router's `uniswapV3MintCallback` trusts `msg.sender` to be a real V3 pool and pulls tokens from an attacker-chosen `payer`**.

| Field | Value |
|---|---|
| Date | 2023-07-08 (block **17,646,142**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Civfund router `0x7CAEC5E4a3906d0919895d113F7Ed9b3a0cbf826` (unverified) — selector `0x5ffe72b7` + `uniswapV3MintCallback` |
| Victims | 31 approvers across USDT, USDC, SHIB, BONE, WOOF, LEASH, SANI, ONE, CELL |
| Attacker | EOA `0xc0ccff0b…4985` / contract `0xf466f9f4…3ce2` |
| Attack tx | `0xc42fc0e22a0f60cc299be80eb0c0ddce83c21c14a3dddd8430628011c3e20d6b` |
| Loss | **~$165K** |
| Bug class | Forged V3 mint callback drains approvals |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Civfund_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Civfund_exp" (rewrite)

Fake pool `mint` → router `uniswapV3MintCallback` reads `token1()` from attacker and `payer` from data → `transferFrom(victim, attacker)`. 31 victims, 9 tokens, **≈$165K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Civfund_exp` forks Ethereum at block **17,646,141**:

- PoC: fake pool + callback → 31 approvers drained → **≈$165K** (tx `0xc42fc0e2…0d6b`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
