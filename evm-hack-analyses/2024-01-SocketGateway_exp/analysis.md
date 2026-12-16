# 2024-01 — Socket Gateway: `executeRoute(routeId, routeData)` blindly `delegatecall`s into `routes[routeId]`, and newly-added route **406 `WrappedTokenSwapperImpl`** performs an arbitrary `call` (approve + attacker-chosen target/calldata) — the shared spender's approvals get spent: 656,424.98 USDC from one victim, ~$3.3M across users

**Incident summary:** **`SocketGateway`** (`0x3a23F943181408EAC424116Af7b7790c94Cb97a5`) is a router whose `executeRoute(routeId, routeData)` blindly `delegatecall`s into the route implementation at `routes[routeId]` (src_SocketGateway.sol:87-102). A newly-added route, **id 406 → `WrappedTokenSwapperImpl`** (`0xCC5fDA5e3cA925bd0bb428C8b2669496eE43067e`), contains a `performAction` that in its ERC20→native branch executes an arbitrary `call` — attacker-controlled target and calldata — against approvals held by the gateway.

Attack (Ethereum mainnet, fork at **19,021,453**, **Jan 16, 2024**, tx `0xc6c3331fa8c2d30e1ef208424c08c039a89e510df2fb6ae31e5aa40722e28fd6`; attacker EOA `0x50DF5a2217588772471B84aDBbe4194A2Ed39066`, contract `0xf2D5951bB0A4d14BdcC37b66f919f9A1009C05d1`; victim `0x7d03149A2843E4200f07e858d6c0216806Ca4242`; USDC `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`):
1. calls `executeRoute(406, …)` with crafted `routeData` routing to `performAction`;
2. the route's arbitrary call runs in the gateway's context — the approved shared spender — and pulls the victim's **656,424.984436 USDC** to the attacker;
3. the sweep hit multiple approved users → **~$3.3M** total.

**Loss: ~$3.3M total; +656,424.98 USDC this PoC.** Bug class: **arbitrary external call with attacker-controlled target + calldata, executed against approvals held by a shared spender**.

| Field | Value |
|---|---|
| Date | Jan 16, 2024 (fork at **19,021,453**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `WrappedTokenSwapperImpl` `0xCC5fDA5e3cA925bd0bb428C8b2669496eE43067e` (route 406) |
| Entry point | `SocketGateway` `0x3a23F943181408EAC424116Af7b7790c94Cb97a5` |
| Victim (PoC) / token | `0x7d03149A…4242`; USDC `0xA0b86991…6eB48` |
| Attacker | EOA `0x50DF5a22…9066` / contract `0xf2D5951b…05d1` |
| Attack tx | `0xc6c3331fa8c2d30e1ef208424c08c039a89e510df2fb6ae31e5aa40722e28fd6` |
| Loss | **~$3.3M total; 656,424.98 USDC here** |
| Bug class | Arbitrary call in route 406 |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SocketGateway_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SocketGateway_exp" (rewrite)

`executeRoute(406, crafted)` → arbitrary call via `WrappedTokenSwapperImpl` → 656,424.98 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-SocketGateway_exp` forks Ethereum at block **19,021,453**:

- PoC: attacker USDC after **656,424.984436** (tx `0xc6c3331f…8fd6`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-validation`.
