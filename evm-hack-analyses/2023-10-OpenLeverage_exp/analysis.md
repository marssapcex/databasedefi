# 2023-10 — OpenLeverage `RewardVaultDelegator`: `initialize()` had no "already initialized" guard, and the proxy `delegatecall`s unknown selectors — re-init through the proxy to overwrite `admin`, `setImplementation(attacker)`, then `delegatecall` a `transferFrom` sweep of every prior approver: 37.14 BNB

**Incident summary:** **`RewardVaultDelegator`** (proxy `0x7bACB1c805CbbF7c4f74556a4B34FDE7793d0887`, logic `0x3D11015d9044cAbBB2504448e37f20d0d56E36F8`, Solidity v0.8.15, opt 200) is a Compound-style delegator: its `admin` (slot 1) is meant to be set **once** by the constructor delegating to the implementation's `initialize(...)` (lines 14-25); afterwards all unknown calls fall through `fallback()` into the implementation via `delegatecall` (DelegatorInterface.sol:69-93). The implementation's **`initialize(...)` had no "already initialized" guard** — so calling it a second time *through the proxy* overwrites the proxy's `admin` slot.

Attack (BSC, fork at **32,820,951**, ~October 2023, tx `0xd88f26f2f9145fa413db0cfd5d3eb121e3a50a3fdcee16c9bd4731e68332ce4b`; attacker EOA `0x8ebd046992afe07eacce6b9b3878fdb45830f42b`, contract `0x5366c6ba729d9cf8d472500afc1a2976ac2fe9ff`; original admin OpenLeverage Deployer `0xE9547CF7…D29B`):
1. **re-initializes** the proxy: `initialize(attacker, attacker, 1)` → storage slot 1 (`admin`) rewritten from the deployer to the attacker;
2. as admin, calls `onlyAdmin` **`setImplementation()`** pointing the proxy at the attacker's contract;
3. calls arbitrary selector `a(address)` — no such function → `fallback()` → **`delegatecall`** into the attacker's contract, running with the proxy's identity and its outstanding ERC20 approvals;
4. inside the delegatecall `transferFrom`s tokens out of addresses that had ever approved the proxy (RACA, BUSDT, FLOKI, OLE, CSIX holders — 5 EOAs/contracts) and swaps the proxy's residual balances;
5. total **37.13666 BNB (~$8K)**.

**Loss: ~$8K (37.137 BNB).** Bug class: **re-initializable proxy (missing initializer guard) → admin hijack → arbitrary `delegatecall` via attacker-controlled implementation**.

| Field | Value |
|---|---|
| Date | ~October 2023 (fork at **32,820,951**) |
| Chain / block | BSC |
| Vulnerable contract | `RewardVaultDelegator` proxy `0x7bACB1c805CbbF7c4f74556a4B34FDE7793d0887` (logic `0x3D11015d…36F8`, v0.8.15) |
| Victims | proxy residual balances + 5 prior approvers (RACA, BUSDT, FLOKI, OLE, CSIX) |
| Attacker | EOA `0x8ebd0469…f42b` / contract `0x5366c6ba…e9ff` |
| Attack tx | `0xd88f26f2f9145fa413db0cfd5d3eb121e3a50a3fdcee16c9bd4731e68332ce4b` |
| Loss | **37.13666 BNB (~$8K)** |
| Bug class | Re-initializable proxy → delegatecall |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OpenLeverage_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OpenLeverage_exp" (rewrite)

`initialize` again → admin → `setImplementation(attacker)` → delegatecall sweep → **37.14 BNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-OpenLeverage_exp` forks BSC at block **32,820,951**:

- PoC: **37.13666 BNB** (tx `0xd88f26f2…ce4b`).
- Registry notes: classes `vuln/access-control/uninitialized-proxy · vuln/dependency/unsafe-external-call`.
