# 2024-09 — WXETA (BSC): the EIP-2535 Diamond's `WXETA` facet keeps its state in its **own** namespace (`keccak256('wxeta.facet')`), and its `initialize()` only checks `require(!s.initialized)` — the flag was still `false` on-chain (the constructor + `diamondCut` only init the Diamond's slots): call `initialize(type(uint256).max)` → become owner + authorized minter, `mint(pair, 1e33)`, `pair.swap(0, BUSD−1e18)`: 88.30 WBNB

**Incident summary:** **`WXetaDiamond`** (`0x05c2dD9cf547C6cCCF91245346E6E1BC9926cae7`, BSC, Solidity v0.8.17, optimizer 200) is the canonical SolidState EIP-2535 reference Diamond (`@solidstate/contracts` v0.0.30); all token logic lives in the **`WXETA` facet** (`0x7c83Dc…`). That facet keeps state in an **independent diamond-storage namespace** (`keccak256('wxeta.facet')`, WXETA.sol:21-41: `owner`, `initialized`, `_maxSupply`, `_totalSupply`, `authorized` minters, balances, allowances), *separate* from the Diamond's own `solidstate.contracts.storage.*` owner storage. Its **`initialize()`** (WXETA.sol:56-65) has **no access control** — only `require(!s.initialized)` — and whoever calls it first becomes `owner` **and** an `authorized` minter. Critically, the facet's per-namespace `initialized` flag was still **`false`** on-chain (trace shows 0 → 1), because the diamond was set up via its constructor + `diamondCut`, which only initializes the *Diamond's* slots — the facet was left forever-initializable by anyone.

Attack (BSC, block **42,284,161**, **September 15, 2024**, tx `0x614da880bd46e98131accd9a83917abf3d56dac94caf13ae98eeff504eea3704`; attacker EOA `0x57ecF40B596274a985967e3F698437aE0a9600A0`, contract `0x11Bffb96DAa9b0C47FEf01401eb089549e87604E`):
1. calls **`initialize(type(uint256).max)`** on the proxy — claims `owner`, sets `authorized[attacker] = true`, `_maxSupply = uint256.max`;
2. calls **`mint(pair, 1e33)`** — gated only by `onlyAuthorized`, which the attacker now satisfies — minting 10³³ WXETA **directly into the WXETA/BUSD pair** (`0xF5a32e5E54a771B9d3C853143db74449B721C03B`);
3. calls `pair.swap(0, balPair − 1e18, attacker, "")` — the pair now physically holds the fresh 10³³ WXETA so the constant-product k-check passes and it pays out almost its entire BUSD reserve (**49,847.5 BUSD**);
4. swaps BUSD → **88.30 WBNB** (~$110,000 per TenArmor) and unwraps; balance 0.020 BNB → 88.312 BNB (**+88.29 BNB**).

**Loss: ~49,847.5 BUSD → 88.30 WBNB (~$110K).** Bug class: **missing access control on an (un-called) per-facet `initialize()` → privilege takeover → unlimited mint → broken AMM invariant**.

| Field | Value |
|---|---|
| Date | Sep 15, 2024 (block **42,284,161**) |
| Chain / block | BSC |
| Vulnerable contract | `WXetaDiamond` `0x05c2dD9cf547C6cCCF91245346E6E1BC9926cae7` (v0.8.17) |
| Logic facet | `WXETA` |
| Victim pool | WXETA/BUSD pair `0xF5a32e5E54a771B9d3C853143db74449B721C03B` |
| Attacker | EOA `0x57ecF40B…00A0` / contract `0x11Bffb96…604E` |
| Attack tx | `0x614da880bd46e98131accd9a83917abf3d56dac94caf13ae98eeff504eea3704` |
| Loss | **49,847.5 BUSD → 88.30 WBNB (~$110K)** |
| Bug class | Uninitialized facet `initialize()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *WXETA_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "WXETA_exp" (rewrite)

Facet `initialize()` unguarded → owner + minter → `mint(pair, 1e33)` → `pair.swap` pays out BUSD → WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-WXETA_exp` forks BSC at block **42,284,161**:

- PoC: `_maxSupply = uint256.max`; 1e33 minted to pair; **49,847.5 BUSD → 88.30 WBNB** (tx `0x614da880…3704`).
- Registry notes: classes `vuln/access-control/uninitialized-proxy · vuln/access-control/missing-auth · vuln/access-control/broken-logic`.
