# 2024-04 — MARS (BSC): a **reflection** token whose tax re-credits every holder **inside `_transfer`**, including the Pancake pair — yet the pair prices only from its snapshotted `reserve`, so the pair's real balance steadily exceeds its recorded reserve; flash 350 WBNB, buy MARS in chunks to fresh receivers, sell back at the stale favorable rate: ~14 WBNB

**Incident summary:** **MARS** (`0x3dC7E6FF0fB79770FA6FB05d1ea4deACCe823943`, BSC, source unverified/obfuscated) is a **reflection / fee-on-transfer** token: every `_transfer` skims a tax and redistributes it as extra MARS balance proportionally to existing holders, **including the PancakeSwap V2 pair**. A V2 pair only refreshes its pricing `reserve` from its actual balance on `sync`/swap, so the pair's `balanceOf` and its `reserve` diverge by the sum of all reflections it silently accumulated — a classic "bad reflection" desync.

Attack (BSC, block **37,903,299**, **Apr 16, 2024**, tx `0x25e2af0a55581d5629a933af9fedd3c70e6d0c320f0b72700ca80e5cdd36c80b`; attacker EOA `0x306174b707ebf6d7301a0bcd898ae1666ec176ae`, contract `0x797acb321cb10154aa807fcd1e155c34135483cd`; MARS/WBNB pair priced via V2 router `0x10ED43C718714eb63d5aA57B78B54704E256024E`; flash 350 WBNB from Pancake V3 pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`):
1. **flash-loans 350 WBNB**;
2. **repeatedly buys MARS** in ~`getAmountsIn(1000 MARS)`-sized WBNB chunks, each routed to a freshly deployed `TokenReceiver` the attacker pulls the MARS back from — each buy pushes MARS into the pair and the pair's real balance climbs from reflections;
3. **repeatedly sells MARS back** in 1,000-MARS chunks: because the pair's actual MARS balance is now far above its recorded reserve, the sells extract WBNB at a stale, favorable rate;
4. repays 350 WBNB + fee; 350 in → 365 out → **~+14 WBNB** (PoC). Live, the loop repeated across pools/chunks until **>$100K** was drained.

**Loss: > $100K live (PoC +14 WBNB on a 350 WBNB flash).** Bug class: **reflection/fee-on-transfer token whose tax credits holders inside `_transfer`, desyncing the AMM pair's balance from its stored reserve** (plus flash-loan amplification).

| Field | Value |
|---|---|
| Date | Apr 16, 2024 (block **37,903,299**) |
| Chain / block | BSC |
| Vulnerable contract | MARS `0x3dC7E6FF0fB79770FA6FB05d1ea4deACCe823943` (unverified) |
| Victim pool | MARS/WBNB Pancake V2 pair |
| Flash source | Pancake V3 pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050` |
| Attacker | EOA `0x306174b7…76ae` / contract `0x797acb32…83cd` |
| Attack tx | `0x25e2af0a55581d5629a933af9fedd3c70e6d0c320f0b72700ca80e5cdd36c80b` |
| Loss | **~+14 WBNB (PoC); >$100K live** |
| Bug class | Reflection/reserve desync |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MARS_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MARS_exp" (rewrite)

Flash 350 WBNB → chunked buys via fresh receivers accumulate reflections on pair → sells at stale reserve → **~14 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-MARS_exp` forks BSC at block **37,903,299**:

- PoC: 350 WBNB flash; 365 after; fee repaid; net **~14 WBNB** (tx `0x25e2af0a…c80b`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
