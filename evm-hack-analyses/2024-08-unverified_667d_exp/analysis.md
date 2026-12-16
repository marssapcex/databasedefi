# 2024-08 — Unverified admin router `0x8DE7…34E9` (BSC): `grantRole(bytes32,address)` was deployed **without `onlyRole(getRoleAdmin(role))`** — anyone self-grants `DEFAULT_ADMIN_ROLE` (0x00), then `adminWithdraw(handler, DAI, attacker, 10,463.638…e18)` forwards `handler.withdraw(...)`: 10,463.64 DAI

**Incident summary:** `0x8DE7EAbA58EfB23B6F323984377af582B23134e9` (BSC, **unverified**, Solidity 0.6.12) is an OpenZeppelin-`AccessControl`-based admin router; its handler/custodian `0x667DFEd3C4D56DF32Ecc3F2E3CE5BcC4ef03A6Dc` (Solidity 0.8.0, unverified) holds the DAI. The privileged `adminWithdraw(...)` is correctly protected — calling it without `DEFAULT_ADMIN_ROLE` reverts — but one function over, **`grantRole(bytes32,address)` was deployed *without* the standard `onlyRole(getRoleAdmin(role))` guard**: in a correct OZ deployment only an existing role admin may grant a role; here **anyone can call `grantRole(0x00, <themselves>)`** and instantly become a `DEFAULT_ADMIN_ROLE` holder. Two calls, both inside the attacker contract's constructor, drain the custodian.

Attack (BSC, block **41,770,502**, **2024-08-29** 02:30:37 UTC, tx `0x56d3ed5f635b009e19d693e432479323b23b3eb368cf04e161adbc672a15898e`; attacker EOA `0x847705EEB01b4f2Ae9a92BE12615C1052F52e7Ad`, contract `0xA2d1e47e1A154dD51f2eae0413100c4F8ABE13C7`):
1. `vul.grantRole(bytes32(0), address(this))` → the attacker contract now holds `DEFAULT_ADMIN_ROLE`;
2. `vul.adminWithdraw(handler, DAI, attacker, 10_463.638…e18)` → the router forwards `handler.withdraw(DAI, attacker, amount)`, transferring the handler's entire DAI balance (`0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3`) to the attacker;
3. net theft **10,463.638549999999999999 DAI** — no flash loan, no price manipulation, no capital.

**Loss: 10,463.64 DAI (~$10.5K).** Bug class: **broken access control — un-gated `grantRole` (anyone can self-assign `DEFAULT_ADMIN_ROLE`)**.

| Field | Value |
|---|---|
| Date | 2024-08-29 (block **41,770,502**) |
| Chain / block | BSC |
| Vulnerable contract | admin router `0x8DE7EAbA58EfB23B6F323984377af582B23134e9` (unverified, 0.6.12) |
| Victim / custodian | handler `0x667DFEd3C4D56DF32Ecc3F2E3CE5BcC4ef03A6Dc` (0.8.0) |
| Token stolen | DAI `0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3` |
| Attacker | EOA `0x847705EE…e7Ad` / contract `0xA2d1e47e…13C7` |
| Attack tx | `0x56d3ed5f635b009e19d693e432479323b23b3eb368cf04e161adbc672a15898e` |
| Loss | **10,463.64 DAI (~$10.5K)** |
| Bug class | Unguarded `grantRole` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *unverified_667d_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "unverified_667d_exp" (rewrite)

`grantRole(0x00, self)` → now admin → `adminWithdraw` forwards handler's DAI to attacker.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-unverified_667d_exp` forks BSC at block **41,770,502**:

- PoC: **10,463.638549999999999999 DAI** from handler `0x667D…A6Dc` (tx `0x56d3ed5f…898e`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-owner-check`.
