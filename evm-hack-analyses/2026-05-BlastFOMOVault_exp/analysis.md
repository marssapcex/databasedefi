# 2026-05 — BlastFOMOVault: BlastFOMOVault claimBonus clone-churn drains BNB bonus pool

**Incident summary:** 1. BlastFOMOVault turns buy-tax BNB into a decaying hype meter. When hype crosses threshold, Blast Mode opens and anyone can call claimBonus(referrer). 2. Each successful claim pays (bonusPool * bonusBps) / 10_000 BNB (5–20% of the current pool) and sets lastClaimedRound[msg.sender] = blastRound. 3. That lock is address-identity only. A fresh CREATE contract is a new msg.sender and can claim again in the same blastRound. There is no stake, no signature, no durable ID. 4. Attacker flash-borrows 120 WBNB (ListaDAO Moolah), routes BlastFOMO via Pancake so tax/processor accounting keeps blast mode/hype live, then spins ~100 minimal clones that each claimBonus and selfdestruct BNB home. 5. Offline PoC: attacker keeps 1.289508079648543283 BNB; vault native balance drops by ~1.86 BNB. Two design choices compose into a drain: nonReentrant only prevents reentrancy into claimBonus on the same call frame; it does not stop sequential claims from distinct clones. The flash loan + Pancake leg is operational scaffolding (keep hype/blast mode live and fund temporary paths); the invariant break is en

**Loss: 1.289508079648543283 BNB offline (historical on-chain ~1.288418562948543283 BNB).** Bug class: **vuln/logic/missing-check · vuln/access-control/broken-logic · vuln/logic/reward-calculation**.

| Field | Value |
|---|---|
| Date | BSC / fork 97306496 (attack 97306497) / ~2026-05-09 |
| Chain / block | BSC / fork 97306496 (attack 97306497) / ~2026-05-09 |
| Vulnerable contract | BlastFOMOVault — 0xbFb18B2C1c1B6B099F0E2b1E962c03210f24900E |
| Victim / pool | 0xA7f1d4a9bca6884F464CCD2407909D504e407777 |
| Attacker | 0xAEA29218262dc6b0904Ca077f6527C49dfd426D9 |
| Attack tx | 0x0e37a1ba8ae064a10286abbe6bc9c7f89078c252f5db9d3e78115be8d4f189f3 |
| Loss | 1.289508079648543283 BNB offline (historical on-chain ~1.288418562948543283 BNB) |
| Bug class | vuln/logic/missing-check · vuln/access-control/broken-logic · vuln/logic/reward-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-BlastFOMOVault_exp/BlastFOMOVault_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-BlastFOMOVault_exp" (rewrite)

1. BlastFOMOVault turns buy-tax BNB into a decaying hype meter. When hype crosses threshold, Blast Mode opens and anyone can call claimBonus(referrer). 2. Each successful claim pays (bonusPool * bonusBps) / 10_000 BNB (5–20% of the current pool) and sets lastClaimedRound[msg.sender] = blastRound. 3. That lock is address-identity only. A fresh CREATE contract is a new msg.sender and can claim again in the same blastRound. There is no stake, no signature, no durable ID. 4. Attacker flash-borrows 120 WBNB (ListaDAO Moolah), routes BlastFOMO via Pancake so tax/processor accounting keeps blast mode/hype live, then spins ~100 minimal clones that each claimBonus and selfdestruct BNB home. 5. Offline PoC: attacker keeps 1.289508079648543283 BNB; vault native balance drops by ~1.86 BNB. Two design choices compose into a drain: nonReentrant only prevents reentrancy into claimBonus on the same call frame; it does not stop sequential claims from distinct clones. The flash loan + Pancake leg is operational scaffolding (keep hype/blast mode live and fund temporary paths); the invariant break is en

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-BlastFOMOVault_exp`: loss 1.289508079648543283 BNB offline (historical on-chain ~1.288418562948543283 BNB); date BSC / fork 97306496 (attack 97306497) / ~2026-05-09.
- Registry classes: `vuln/logic/missing-check · vuln/access-control/broken-logic · vuln/logic/reward-calculation`.
