# 2022-12 — Rubic Exchange: `routerCallNative()` lets the caller pick any whitelisted "router" — the USDC token itself is whitelisted — and passes raw `_data` to it via `functionCallWithValue`, so `transferFrom(victim, attacker, …)` drains 26 users' standing approvals for 1,475,491.81 USDC

**Incident summary:** **`RubicProxy`** is a cross-chain aggregator: users **approve the proxy** to spend their tokens, then the proxy forwards the trade to an external "router" via a low-level call. The flaw: **`routerCallNative(...)`** takes **both the call target (`_params.router`) and the raw calldata (`_data`) from the caller**, and the only safety check is that `_params.router` is in the `availableRouters` whitelist — then it calls `AddressUpgradeable.functionCallWithValue(_params.router, _data, _amountIn)`. The whitelist **contained the USDC token address itself** (`0xA0b8…eB48`); tokens are valid swap "routers" in many aggregators, so it was not obviously wrong — but it is fatal here: the attacker sets `_params.router = USDC` and `_data = transferFrom(victim, attacker, amount)`. Because the **proxy** is `msg.sender` of that call and victims had approved the proxy, **USDC moves each victim's balance to the attacker**.

Affected contracts: **`RubicProxy` v1** `0x3335A88bb18fD3b6824b59Af62b50CE494143333` and **`RubicProxy` v2** `0x33388CF69e032C6f60A420b37E44b1F5443d3333` (Solidity v0.8.16, optimizer 1, 100,000 runs). **Victims: 26 EOAs** holding USDC with a standing approval to one of the two proxies. Attack (Ethereum mainnet, block **16,260,580**, **Dec 25, 2022**, reference tx `0x9a97d85642f956ad7a6b852cf7bed6f9669e2c2815f3279855acf7f1328e7d46`; live attacker EOA `0x57008B7e8eb3CB3b9b9821e7E0a5f0Ff4F1d6726`; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`).

**Loss: ~$1,475,491.81 USDC (1,475,491.811413 USDC) skimmed from users who had approved the Rubic proxies.** Bug class: **arbitrary external call with attacker-controlled target + calldata (allowance abuse / "router" call injection)**.

| Field | Value |
|---|---|
| Date | Dec 25, 2022 (block **16,260,580**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contracts | `RubicProxy` v1 `0x3335A88bb18fD3b6824b59Af62b50CE494143333`; v2 `0x33388CF69e032C6f60A420b37E44b1F5443d3333` (v0.8.16, opt 1, 100k runs) |
| Victims | 26 EOAs with standing USDC approvals to the proxies |
| Attacker EOA (live) | `0x57008B7e8eb3CB3b9b9821e7E0a5f0Ff4F1d6726` |
| Reference tx | `0x9a97d85642f956ad7a6b852cf7bed6f9669e2c2815f3279855acf7f1328e7d46` |
| Loss | **~1,475,491.81 USDC** |
| Bug class | Arbitrary external call with attacker-controlled target + calldata |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Rubic_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Rubic_exp" (rewrite)

Users approve `RubicProxy`; the proxy forwards trades to a "router" via `routerCallNative(BaseCrossChainParams _params, bytes _data)`. Both `_params.router` and `_data` are caller-supplied; the sole gate is whitelist membership `availableRouters.contains(_params.router)`. The whitelist included **USDC itself**. Attacker sets `router = USDC`, `_data = transferFrom(victim, attacker, amount)`; the proxy calls USDC as `msg.sender`, moving each of 26 victims' approved balances → **1,475,491.81 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-Rubic_exp` forks Ethereum at block **16,260,580**:

- PoC: `routerCallNative({router: USDC, ...}, transferFrom(victim, attacker, amt))` for 26 victims → **1,475,491.811413 USDC** (tx `0x9a97d856…7d46`).
- Registry notes: v0.8.16 opt 1/100k runs; bug class "arbitrary external call with attacker-controlled target + calldata (allowance abuse / 'router' call injection)".
