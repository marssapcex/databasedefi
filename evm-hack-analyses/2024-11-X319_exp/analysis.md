# 2024-11 — Stake319 (X319) (BSC): a permissionless `claimEther()` never checks `msg.sender` — call it and take the token contract's whole native balance: 20.85 BNB

**Incident summary:** **`Stake319`** (token **X319**, `0xedD632eAf3b57e100aE9142e8eD1641e5Fd6b2c0`, BSC, **unverified**) held **20.85 BNB** as its native balance. It exposes a fund-withdrawing function **`claimEther()`** with **missing access control** — `msg.sender` is never checked — so anyone can call it and drain the contract's entire BNB balance. (Bug class: missing access control on a fund-withdrawing function; class also noted as `/broken-logic`.)

Attack (BSC, block **43,860,720**, **2024-11-09** 14:34:32 UTC, tx `0x679028cb0a5af35f57cbea120ec668a5caf72d74fcc6972adc7c75ef6c9a9092`; attacker EOA `0xE60329A82C5aDD1898bA273FC53835Ac7e6fD5cA`, contract `0x54588267066dDBC6f8Dcd724D88C25e2838B6374`):
1. calls `claimEther()` on the X319 contract;
2. the contract sends its **20.85 BNB** to the caller;
3. net **+20.85 BNB (≈$12.9K)** — 100% of the BNB it held.

**Loss: 20.85 BNB (~$12.9K).** Bug class: **missing access control on a fund-withdrawing function (`msg.sender` never checked)**.

| Field | Value |
|---|---|
| Date | 2024-11-09 (block **43,860,720**) |
| Chain / block | BSC |
| Vulnerable contract | `Stake319` (X319) `0xedD632eAf3b57e100aE9142e8eD1641e5Fd6b2c0` (unverified) |
| Victim | The token contract itself (20.85 BNB) |
| Attacker | EOA `0xE60329A8…d5cA` / contract `0x54588267…6374` |
| Attack tx | `0x679028cb0a5af35f57cbea120ec668a5caf72d74fcc6972adc7c75ef6c9a9092` |
| Loss | **+20.85 BNB (~$12.9K)** |
| Bug class | Unprotected `claimEther()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *X319_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "X319_exp" (rewrite)

Call `claimEther()` → contract sends its 20.85 BNB to caller.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-X319_exp` forks BSC at block **43,860,720**:

- PoC: **+20.85 BNB** (≈$12.9K) (tx `0x679028cb…9092`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/broken-logic`.
