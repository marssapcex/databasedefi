# 2024-09 — INUMI (ETH): **neither** `setMarketingWallet(address)` (selector `0x5d098b38`, slot 8) **nor** `rescueEth()` (selector `0xce31a06b`) checks the caller — set the marketing wallet to your contract, call `rescueEth()`: the token pays its whole 5.0 ETH balance to you

**Incident summary:** The **INUMI** token contract (`0xdb27D4ff4bE1cd04C34A7cB6f47402c37Cb73459`, Ethereum, **unverified**, Solidity ^0.8.x; "Inumi", 18 decimals) is a standard tax token whose fees are routed to a *marketing wallet*, with two administrative helpers: **`setMarketingWallet(address)`** (selector `0x5d098b38`) — overwrites the stored marketing wallet in storage **slot 8** — and **`rescueEth()`** (selector `0xce31a06b`) — forwards the contract's entire ETH balance to the currently-stored marketing wallet. **Neither function checks the caller** — no `onlyOwner`, no `require(msg.sender == owner)`. Anyone can set the marketing wallet to an address they control and call `rescueEth()` to have the contract pay its whole ETH balance there. The 5 ETH was real fee revenue the token had accumulated (marketing/buy-back tax swapped to ETH and held by the contract).

Attack (Ethereum mainnet, block **20,729,549**, **Sep 11, 2024**, tx `0xbeef352f716973043236f73dd5104b9d905fd04b7fc58d9958ac5462e7e3dbc1`; attacker EOA `0xd215FFaf0F85fB6f93F11E49Bd6175ad58af0Dfd`, contract `0xd129D8C12f0e7aA51157D9e6cc3F7Ece2dc84ecD`):
1. `setMarketingWallet(attackerContract)` — slot 8 flips from owner `0x95d4…604d6d` to `0xd129…84ecD`;
2. `rescueEth()` — the contract sends its **5.000000000000000000 ETH** balance to the now attacker-controlled marketing wallet;
3. net **5.0 ETH (~$11,000)** for ~$2 of gas.

**Loss: ~$11,000 (5.0 ETH).** Bug class: **missing access control (broken authorization) on a privileged setter + ETH-rescue function**.

| Field | Value |
|---|---|
| Date | Sep 11, 2024 (block **20,729,549**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | INUMI `0xdb27D4ff4bE1cd04C34A7cB6f47402c37Cb73459` (unverified) |
| Victim | INUMI token contract (held 5 ETH) |
| Attacker | EOA `0xd215FFaf…0Dfd` / contract `0xd129D8C1…4ecD` |
| Attack tx | `0xbeef352f716973043236f73dd5104b9d905fd04b7fc58d9958ac5462e7e3dbc1` |
| Loss | **5.0 ETH (~$11,000)** |
| Bug class | Unguarded setter + `rescueEth` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *INUMI_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "INUMI_exp" (rewrite)

`setMarketingWallet(self)` → `rescueEth()` → 5 ETH out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-INUMI_exp` forks Ethereum at block **20,729,549**:

- PoC: **5.000000000000000000 ETH** drained (tx `0xbeef352f…dbc1`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-owner-check`.
