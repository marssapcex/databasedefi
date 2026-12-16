# 2024-07 — DoughFina (ETH): Connector ID 22's **public** `flashloanReq(...)` takes its **DSA address and swap calls from caller-supplied data** — then `IDoughDsa(dsa).executeAction(...)` passes because the *connector itself* is msg.sender — `DoughDsa.executeAction` / `AaveActions.executeAaveAction` only check `msg.sender == connector` (confused deputy) + an arbitrary `.call()`: withdraw any user's Aave V3 collateral: 596.74 WETH (~$1.78M in this DSA; ~$1.81M total)

**Incident summary:** DoughFina is a leverage/automation layer on Aave V3: `DoughIndex` (`0x5390724Ca3b0880242C7b1eF08Eb9B1AbE698C0e`, TransparentUpgradeableProxy) maps connector IDs → connectors, and each user's **DSA** (`DoughDsa` proxy) holds their Aave V3 aTokens/debt. **`ConnectorDeleverageParaswap`** (`0x9f54e8eAa9658316Bb8006E03FFF1cb191AafBE6`, Connector ID 22, Solidity 0.8.24) is meant to be invoked **through** the user's DSA. The fatal mistake: it exposes a fully **public** entry point `flashloanReq(...)` (111-114) that (1) takes an Aave flash loan and re-enters via `executeOperation`; (2) decodes **caller-supplied** `data` to learn which **DSA address** and which swap calls to operate on (262); (3) calls `IDoughDsa(dsaAddress).executeAction(...)` to **withdraw that DSA's Aave collateral** (322-329); (4) performs an **arbitrary `.call()`** to an attacker-chosen target with attacker-chosen calldata (331-345). The downstream guards — `DoughDsa.executeAction` (DoughDsa.sol:90-92) and `AaveActions.executeAaveAction` (AaveActions.sol:52-54) — only check `msg.sender == <the registered connector>`. Since the connector *is* the registered connector and *is* the one calling, the check passes for **any** victim DSA the attacker names (confused deputy).

Attack (Ethereum mainnet, block **20,288,622**, **July 12, 2024**, tx `0x92cdcc732eebf47200ea56123716e337f6ef7d5ad714a2295794fdc6031ebb2e`; attacker EOA `0x67104175fc5fabbdb5a1876c3914e04b94c71741`, contract `0x11a8dc866c5d03ff06bb74565b6575537b215978`):
1. calls `flashloanReq` naming victim DSA `0x534a3bb1eCB886cE9E7632e33D97BF22f838d085`;
2. inside `executeOperation`, the connector forwards `executeAction` — which passes the `msg.sender == connector` guard — and the victim DSA withdraws its Aave V3 **aWETH** collateral;
3. the arbitrary call routes the **596.744648055377423623 WETH** to the attacker;
4. repeated across victim DSAs for the reported **~$1.81M** total.

**Loss: ~$1.81M total (596.74 WETH in this PoC).** Bug class: **broken access control — caller validation that authenticates the *contract* but not the *operation* (confused deputy) + arbitrary external call with attacker-controlled target & calldata**.

| Field | Value |
|---|---|
| Date | July 12, 2024 (block **20,288,622**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ConnectorDeleverageParaswap` `0x9f54e8eAa9658316Bb8006E03FFF1cb191AafBE6` (0.8.24) |
| Co-vulnerable | `DoughDsa.executeAction` / `AaveActions.executeAaveAction` |
| Victim DSA (PoC) | `0x534a3bb1eCB886cE9E7632e33D97BF22f838d085` |
| Attacker | EOA `0x67104175…1741` / contract `0x11a8dc86…5978` |
| Attack tx | `0x92cdcc732eebf47200ea56123716e337f6ef7d5ad714a2295794fdc6031ebb2e` |
| Loss | **596.74 WETH (~$1.78M); ~$1.81M total** |
| Bug class | Public flashloan connector, confused deputy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DoughFina_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DoughFina_exp" (rewrite)

Public `flashloanReq` → connector calls victim DSA → guard passes (connector == msg.sender) → withdraw aWETH → arbitrary call.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-DoughFina_exp` forks Ethereum at block **20,288,622**:

- PoC: **+596.744648055377423623 WETH** from DSA `0x534a3bb1…d085` (tx `0x92cdcc73…bb2e`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
