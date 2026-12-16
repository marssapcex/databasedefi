# 2023-12 — Telcoin: an EIP-1167 `CloneableProxy` was deployed but **never initialized**, and its shared logic's **public `initialize(address _logic, bytes data)`** both sets the beacon slot and **`delegatecall`s `_logic` with `data`** — point it at your own contract with `transferTELFromCloneableProxy()` and sweep the proxy's 6,018,296.75 TEL (~$1.24M fleet-wide)

**Incident summary:** Telcoin deployed a fleet of upgradeable **`CloneableProxy`** contracts as EIP-1167 minimal clones forwarding to shared logic `0x10d0E9755C67Ab37089aCb4f51E8b4eE407FE853` (unverified). That logic exposes a **public, unprotected `initialize(address _logic, bytes data)`** which sets the proxy's ERC-1967 beacon/implementation slot to `_logic` and **`delegatecall`s `_logic` with `data`**. The clone `0x56BCADff30680EBB540a84D75c182A5dC61981C0` had been deployed but **never initialized** (`_initialized == 0`), so the `Initializable` guard ("contract is already initialized") did not fire.

Attack (Polygon, block **51,546,495**, **2023-12-25**, tx `0x35f50851c3b754b4565dc3e69af8f9bdb6555edecc84cf0badf8c1e8141d902d`; attacker EOA `0xdb4b84f0e601e40a02b54497f26e03ef33f3a5b7`; TEL `UChildERC20` proxy `0xdF7837DE1F2Fa4631D716CF2502f8b230F1dcc32`, logic `0x805b7033…`):
1. deploys a malicious "logic" contract exposing `transferTELFromCloneableProxy()`;
2. calls `CloneableProxy.initialize(attacker_logic, abi.encodePacked(transferTELFromCloneableProxy.selector))`;
3. inside `initialize`, the proxy sets its beacon to the attacker's contract and `delegatecall`s the function in the proxy's own storage/identity context → `TEL.transfer(attacker, TEL.balanceOf(proxy))`, sweeping **6,018,296.75 TEL**;
4. no flash loan, no price manipulation, no privileged key; repeated against several clones for ~**$1.24M** total.

**Loss: ~$1.24M total; 6,018,296.75 TEL this proxy.** Bug class: **unprotected initializer on an uninitialized proxy → arbitrary-logic `delegatecall` → fund theft**.

| Field | Value |
|---|---|
| Date | 2023-12-25 (block **51,546,495**) |
| Chain / block | Polygon |
| Vulnerable contract | `CloneableProxy#1` `0x56BCADff30680EBB540a84D75c182A5dC61981C0` (EIP-1167 clone) |
| Logic / initialize impl | `0x10d0E9755C67Ab37089aCb4f51E8b4eE407FE853` (unverified) |
| Drained token | TEL `UChildERC20` `0xdF7837DE1F2Fa4631D716CF2502f8b230F1dcc32` |
| Attacker | EOA `0xdb4b84f0…a5b7` |
| Attack tx | `0x35f50851c3b754b4565dc3e69af8f9bdb6555edecc84cf0badf8c1e8141d902d` |
| Loss | **6,018,296.75 TEL (~$1.24M total)** |
| Bug class | Uninitialized proxy + public `initialize` delegatecall |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Telcoin_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Telcoin_exp" (rewrite)

`initialize(attacker_logic, …)` → delegatecall → `TEL.transfer(attacker, balance)` → 6,018,296.75 TEL.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-Telcoin_exp` forks Polygon at block **51,546,495**:

- PoC: single `transfer` moves **6,018,296.75 TEL** proxy → attacker (tx `0x35f50851…902d`).
- Registry notes: classes `vuln/access-control/uninitialized-proxy · vuln/access-control/uninitialized-owner`.
