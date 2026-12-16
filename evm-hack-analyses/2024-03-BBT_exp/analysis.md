# 2024-03 — BBT: `mint()` is gated only by `msg.sender == registry.getContractAddress(role)`, and **`setRegistry(address)` has no access control at all** — repoint `registry` to a contract whose `getContractAddress()` returns `msg.sender`, mint 10 billion BBT for free, dump through four Uni V2 pools: 5.0639 ETH

**Incident summary:** **`BBToken` (BBT)** is an ERC-20 whose `mint(address,uint256)` is *supposed* to be callable only by authorized protocol modules — it checks `msg.sender == registry.getContractAddress(<roleName>)` for one of five roles (`Savings`, `Treasury`, `Insurance`, `Income`, `LockedSavings`). The fatal flaw: **`setRegistry(address _registry)` has no access control at all** — anyone can repoint the token's `registry` storage slot to a contract they control, and that fake registry's `getContractAddress()` simply returns `msg.sender`. With the registry hijacked, `mint()`'s authorization check passes for the attacker, who mints **10 billion BBT (1e37 wei)** out of thin air. The freshly minted BBT is worthless on its own, but it is paired against real liquidity on Uniswap-V2.

Attack (Ethereum mainnet, block **19,417,822**, **Mar 12, 2024** 08:31:47 UTC, tx `0x4019890fe5a5bd527cd3b9f7ee6d94e55b331709b703317860d028745e33a8ca`; compiler v0.8.20, optimizer 200, paris EVM):
1. calls public `setRegistry(attackerRegistry)` → `getContractAddress()` returns attacker;
2. calls `mint(attacker, 1e37)` → 10 billion BBT;
3. dumps through two router swaps across the **BBT/WETH** (`0xDEC556c2DDF5D79f56801e8A669a1eEba23af94d`), **BBT/BLM** (`0x5d16f9736f42bBA1917Ee446BBE9fFb244D31c96`) and **BLM/USDC** pools;
4. net **+5.063858067635448251 ETH (~$17.2K)**.

**Loss: 5.063858 ETH (~$17.2K).** Bug class: **public mint with no access control (gated only by an attacker-repointable `registry`), compounded by a public `setRegistry()`**.

| Field | Value |
|---|---|
| Date | Mar 12, 2024 (block **19,417,822**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `BBToken` (BBT) (v0.8.20, opt 200) |
| Victim pools | BBT/WETH `0xDEC556c2…F94d`; BBT/BLM `0x5d16f973…1c96`; BLM/USDC |
| Attack tx | `0x4019890fe5a5bd527cd3b9f7ee6d94e55b331709b703317860d028745e33a8ca` |
| Loss | **+5.063858 ETH** |
| Bug class | Public `setRegistry` → unauthorized `mint` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BBT_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BBT_exp" (rewrite)

Public `setRegistry` → fake registry → `mint(1e37)` → dump across 4 pools → **5.0639 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-BBT_exp` forks Ethereum at block **19,417,822**:

- PoC: 10B BBT minted; net **+5.063858067635448251 ETH** (tx `0x4019890f…a8ca`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/arithmetic/overflow`.
