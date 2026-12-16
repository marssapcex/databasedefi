# 2023-10 — UniBot Router: the generic-call primitive `0xb2bd16ab` performs a low-level call with attacker-chosen target and payload **as the router itself** — the router holds infinite UNIBOT approvals from every user, so `transferFrom(victim, attacker, balance)` ×17 drains them: 1,482.32 UNIBOT (~$84K this tx; ~$640K campaign)

**Incident summary:** UniBot's router (`0x126c9FbaB3A2FCA24eDfd17322E71a5e36E91865`, unverified) is approved `type(uint256).max` by users on the `UnibbotV2`/UNIBOT token (`0xf819d9Cb1c2A819Fd991781A822de3ca8607c3C9`, Solidity v0.8.20, opt 200) so the Telegram bot can trade on their behalf. The router exposed an internal "generic call" primitive — selector **`0xb2bd16ab`** — taking a **`bytes` payload** and an address list and performing a low-level call forwarding that payload to a target, **as the router itself**, with no restriction of target or payload to legitimate swaps.

Attack (Ethereum mainnet, fork block **18,467,805**, **31 October 2023**, first tx `0xcbe521aea28911fe9983030748028e12541e347b8b6b974d026fa5065c22f0cf`; attacker EOA `0x413e4fb75c300b92fec12d7c44e4c0b4faab4d04`, contract `0x2b326a17b5ef826fa4e17d3836364ae1f0231a6f`):
1. calls `0xb2bd16ab` with payload `transferFrom(victim, attacker, victim_balance)` aimed at UNIBOT — the router is the approved spender, so `msg.sender == router` succeeds;
2. repeats for **17 victims** in one transaction (trace: attacker UNIBOT 0 → **1,482.32 UNIBOT**, exactly the sum of victims' balances);
3. net **+1,482.323347 UNIBOT (~$84K)** this tx; the multi-tx campaign totalled **~$640K**.

**Loss: ~$640K campaign (~$84K this tx).** Bug class: **arbitrary external call with attacker-controlled target + calldata, combined with unlimited token approvals (approval-drain via a swap router)**.

| Field | Value |
|---|---|
| Date | October 31, 2023 (fork block **18,467,805**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | UniBot Router `0x126c9FbaB3A2FCA24eDfd17322E71a5e36E91865` (unverified) — `0xb2bd16ab` |
| Token / victims | UNIBOT `0xf819d9Cb1c2A819Fd991781A822de3ca8607c3C9`; 17 infinite approvers |
| Attacker | EOA `0x413e4fb7…4d04` / contract `0x2b326a17…1a6f` |
| First attack tx | `0xcbe521aea28911fe9983030748028e12541e347b8b6b974d026fa5065c22f0cf` |
| Loss | **+1,482.32 UNIBOT (~$84K this tx; ~$640K campaign)** |
| Bug class | Arbitrary call `0xb2bd16ab` drains approvals |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UniBot_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UniBot_exp" (rewrite)

Router `0xb2bd16ab` → `transferFrom(victim, attacker, bal)` ×17 → **1,482.32 UNIBOT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-UniBot_exp` forks Ethereum at block **18,467,805**:

- PoC: 17 victims, **+1,482.323347 UNIBOT** (tx `0xcbe521ae…0cf`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
