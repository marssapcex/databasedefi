# 2024-09 — Sniper bot `0x5697…` (ETH): a **public, unauthenticated** selector `0x213d8e67` takes a target and raw bytes and runs `target.call(payload)` — call it with `WETH.transferFrom(victim, attacker, 5.0499e18)`: the bot spends its own standing allowance from a whitelisted funder: 5.0499 WETH

**Incident summary:** `0x56974D5AF75B1eF96722052a57735187E9b91751` (Ethereum mainnet, **unverified**, Solidity v0.8.25) behaves like a private MEV/sniper/copy-trading bot (owner `0x9e2CD48Def15a09F0AD8f9F314990cDB02e19b22`; has `owner()`, `isWhitelisted(address)`, `WETH()` getters). The victim `0x7c243E010E086cAaD737D47E5a40A59E8B79E92d` (a whitelisted EOA funder) had granted the bot a near-infinite **WETH approval** (99,999,999,999.998 WETH) so it could trade for them. But the bot exposes a **public, unauthenticated** function (selector `0x213d8e67`) taking a target `address` and a raw `bytes` payload and executing `target.call(payload)` — a generic arbitrary-call helper intended to be owner/whitelist-gated but in fact reachable by anyone.

Attack (Ethereum mainnet, block **20,738,428**, **2024-09-13** 01:32:47 UTC, tx `0x3f0dc68dc89fce3250b9d2de2611384b8af258e83f7a711f666917c5590d13d2`; attacker EOA `0x0000dAAee5FbC2d3fC5a5C0cB456d2c24e4F81dE` (vanity `0x0000…` prefix)):
1. calls `0x213d8e67(token = WETH, data = transferFrom(victim, attacker, 5049899842444876795), 0, 0)`;
2. the bot executes `WETH.transferFrom(victim → attacker, 5.049899842444876795 WETH)` using its own standing allowance;
3. one tx, no flash loan, no oracle — the victim's entire WETH balance swept (**~$12K**). The original DeFiHackLabs PoC modeled only the outcome; the write-up reproduces the actual on-chain path (simplified version kept as `testPoC_Simplified`).

**Loss: ~$12K (5.0499 WETH).** Bug class: **missing access control on an arbitrary external-call primitive + abuse of a standing ERC-20 allowance**.

| Field | Value |
|---|---|
| Date | 2024-09-13 (block **20,738,428**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Sniper bot `0x56974D5AF75B1eF96722052a57735187E9b91751` (unverified, v0.8.25) |
| Victim | EOA `0x7c243E010E086cAaD737D47E5a40A59E8B79E92d` |
| Attacker | EOA `0x0000dAAe…81dE` |
| Attack tx | `0x3f0dc68dc89fce3250b9d2de2611384b8af258e83f7a711f666917c5590d13d2` |
| Loss | **5.049899842444876795 WETH (~$12K)** |
| Bug class | Public arbitrary-call selector |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *unverified_5697_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "unverified_5697_exp" (rewrite)

Selector `0x213d8e67` with WETH `transferFrom(victim, attacker, …)` drains the funder's WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-unverified_5697_exp` forks Ethereum at block **20,738,428**:

- PoC: **5.049899842444876795 WETH** (tx `0x3f0dc68d…13d2`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
