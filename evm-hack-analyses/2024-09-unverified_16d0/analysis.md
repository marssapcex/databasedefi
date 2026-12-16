# 2024-09 — Unverified `0x16D0…` (ETH): `multiCallWithRevert(address token, bytes[] data)` is fully **permissionless** and executes `token.call(data[i])` **as the contract itself** — so anyone inherits the contract's standing token allowances: call `USDT.transferFrom(victim, attacker, balance)`: 329.46 USDT

**Incident summary:** `0x16D0DC96c1BdF283Ce1FF10E01924Ac76B06c95c` (Ethereum mainnet, **unverified**, ~47 KB, 21 external selectors) exposes a fully **permissionless** `multiCallWithRevert(address token, bytes[] data)` (selector `0x11cbe817`; a sibling `multiCall(address,bytes[])` at `0x7330bcc4`). For each entry in `data` it executes `token.call(data[i])` — an arbitrary call on `token`, made from the contract's own address, with no access control and no validation. Some users had previously granted this contract an **infinite USDT allowance** (expecting legit batched transfers on their behalf). Because the arbitrary call is made *as the contract*, its standing allowances are usable by anyone who calls `multiCallWithRevert` — a textbook **confused deputy**: the privileged action ("spend my allowance") is gated only by the attacker's ability to call a public function, not by who they are or whose funds they move.

Attack (Ethereum mainnet, block **20,677,976**, **2024-09-04**, tx `0xf5f251fd4ed77e24d803d8241e2e852f0781a145891411dd4eb45306eacf12a8`; attacker EOA `0x101723dEf8695f5bb8D5d4AA70869c10b5Ff6340`, contract `0x0Bf3ceAEf75e4904Ca08Ff42F0D83E89b16C30b2`):
1. calls `multiCallWithRevert(USDT, [transferFrom(0x2C45a940Db1F16caA1B6bD73725Ea4A3ac6c871B, attacker, 329455616)])`;
2. the victim's allowance to the contract was MAX, so `USDT.transferFrom` (USDT `0xdAC17F958D2ee523a2206206994597C13D831ec7`) succeeds;
3. victim loses **329.455616 USDT (~$329)** — their entire balance; attacker gains the same.

**Loss: ~$329.** Bug class: **permissionless arbitrary external call that inherits the contract's token allowances (confused-deputy / missing access control)**.

| Field | Value |
|---|---|
| Date | 2024-09-04 (block **20,677,976**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `0x16D0DC96c1BdF283Ce1FF10E01924Ac76B06c95c` (unverified) |
| Victim | EOA `0x2C45a940…871B` (infinite USDT allowance) |
| Stolen token | USDT `0xdAC17F958D2ee523a2206206994597C13D831ec7` |
| Attacker | EOA `0x101723dE…6340` / contract `0x0Bf3ceAE…30b2` |
| Attack tx | `0xf5f251fd4ed77e24d803d8241e2e852f0781a145891411dd4eb45306eacf12a8` |
| Loss | **329.455616 USDT** |
| Bug class | Public `multiCall` arbitrary call |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *unverified_16d0* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "unverified_16d0" (rewrite)

`multiCallWithRevert(USDT, [transferFrom(victim, attacker, balance)])` uses contract's allowance.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-unverified_16d0` forks Ethereum at block **20,677,976**:

- PoC: victim −329.455616 USDT, attacker +329.455616 (tx `0xf5f251fd…12a8`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
