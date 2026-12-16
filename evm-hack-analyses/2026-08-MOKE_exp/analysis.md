# 2026-08 — MOKE: MOKE LP Dividend Drain — Stale userLPRecord Double-Claim via Unsynced LP Transfers

**Incident summary:** 1. MokeLPDividend pays BNB dividends proportional to MOKE/WBNB LP holdings, using a MasterChef-style debt model: userLPRecord, userDividendDebt, and global totalDividendPerLP (MokeLPDividend.sol:43-46). 2. Records are updated only in _syncUserLP (MokeLPDividend.sol:131-149). Pancake LP ERC-20 transfers never call sync. MokeToken only syncs on *MOKE* transfers that touch a market pair — not on LP moves. 3. Before the attack, the attacker held ~1,334.18 LP and walked that balance through ~100 EIP-7702 clones, calling syncUserLP on each while totalDividendPerLP == 0. Every clone stored userLPRecord = 1.334e21 and debt = 0, then sent the LP away without re-syncing. On the fork block each clone still has that stale record and zero LP balance. 4. The live attack flash-loaned ~230k BNB from Venus, forced a large taxed MOKE volume so ~1,664.6 BNB landed in the dividend contract, then called distributeDividend(). Accrual used the real lpToken.totalSupply() as the denominator (MokeLPDividend.sol:168-175). 5. Each clone then claimDividend() → _syncUserLP credits pending += recordedLP * totalDiv

**Loss: ~$907.7K (~1,546.5 BNB net to the attacker in the live tx; PoC drains ~1,639 BNB of a 1,664.6 BNB pot via stale LP records — output.txt:456).** Bug class: **vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/governance/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / 113,652,609 (fork PoC at 113,652,608) / 2026-08-02 ~20:50 UTC |
| Chain / block | BSC (chainId 56) / 113,652,609 (fork PoC at 113,652,608) / 2026-08-02 ~20:50 UTC |
| Vulnerable contract | MokeLPDividend — 0x5ae569d8a0539a6a603e96a26ac8caea7ceba377 |
| Victim / pool | MOKE — 0x1a35c16ce21903bc17fd020c4ed73fedc70c1b2a · MOKE/WBNB LP — 0xBA6a49A97Cc725B3C39d6C5ea6dEfFddb64fe6b8 |
| Attacker | 0xE454a9BAC1a44868e4A9Cbe1a4B5ac231D0DCF8a |
| Attack tx | 0x0776048b1b58064fb31b6513721811e7b44d6bdbe7bf5833158b241ca6756a8f |
| Loss | ~$907.7K (~1,546.5 BNB net to the attacker in the live tx; PoC drains ~1,639 BNB of a 1,664.6 BNB pot via stale LP records — output.txt:456) |
| Bug class | vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/governance/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-MOKE_exp/MOKE_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-MOKE_exp" (rewrite)

1. MokeLPDividend pays BNB dividends proportional to MOKE/WBNB LP holdings, using a MasterChef-style debt model: userLPRecord, userDividendDebt, and global totalDividendPerLP (MokeLPDividend.sol:43-46). 2. Records are updated only in _syncUserLP (MokeLPDividend.sol:131-149). Pancake LP ERC-20 transfers never call sync. MokeToken only syncs on *MOKE* transfers that touch a market pair — not on LP moves. 3. Before the attack, the attacker held ~1,334.18 LP and walked that balance through ~100 EIP-7702 clones, calling syncUserLP on each while totalDividendPerLP == 0. Every clone stored userLPRecord = 1.334e21 and debt = 0, then sent the LP away without re-syncing. On the fork block each clone still has that stale record and zero LP balance. 4. The live attack flash-loaned ~230k BNB from Venus, forced a large taxed MOKE volume so ~1,664.6 BNB landed in the dividend contract, then called distributeDividend(). Accrual used the real lpToken.totalSupply() as the denominator (MokeLPDividend.sol:168-175). 5. Each clone then claimDividend() → _syncUserLP credits pending += recordedLP * totalDiv

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-MOKE_exp`: loss ~$907.7K (~1,546.5 BNB net to the attacker in the live tx; PoC drains ~1,639 BNB of a 1,664.6 BNB pot via stale LP records — output.txt:456); date BSC (chainId 56) / 113,652,609 (fork PoC at 113,652,608) / 2026-08-02 ~20:50 UTC.
- Registry classes: `vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/governance/flash-loan-attack`.
