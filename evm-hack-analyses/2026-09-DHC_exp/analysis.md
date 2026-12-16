# 2026-09 — DHC: DHC Award vault — claimed reward can be reset and paid again from the shared pool

**Incident summary:** DHC (DeHealth / RedSonic-style "Award" staking) records a fixed reward in createAward with no per-award locked collateral. participateAward does not require the award to still be unclaimed: a claimed award (status 2) can be reset to status 1 by anyone who owns the position, for as little as 0–2 wei. claimAward then pays the same fixed reward again out of the shared proxy DHC balance. The live attack was four txs in one block: deploy + prime + pledge + cashout. This PoC keeps that shape as typed calls (selectors inferred from the trace; impl is unverified): 1. prime: buy DHC with 10k USDT (flash-loan stand-in), setInviter, createAward(fixed reward). 2. pledge: participateAward full amount, claimAward once (status → 2). 3. cashout: loop { participateAward(id, 2 wei); claimAward(id); } until the proxy cannot cover another reward, dump DHC→USDT, repay 10k, keep the surplus. Net ~71.1k USDT in the reconstruction (on-chain 71,851 USDT). RECONSTRUCTED from trace (impl unverified): There is no claimed[id][user] latch, no burn of the award NFT, no decrease of remaining reward budget. A finite

**Loss: On-chain 71,851.02 USDT. PoC reconstruction 71,100.63 USDT (single-pair dump vs original multi-venue) output.txt.** Bug class: **vuln/logic/incorrect-state-transition · vuln/logic/reward-calculation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BNB Chain / fork 120,055,459 (parent of block 120,055,460) / 2026-09-05 |
| Chain / block | BNB Chain / fork 120,055,459 (parent of block 120,055,460) / 2026-09-05 |
| Vulnerable contract | Award proxy 0xe2A047aADbac51b0116Af1cE91eBDAe4B4202094 → impl 0x5ABB3fe2…8CE1 (unverified) |
| Victim / pool | 0x743F15f4d2481774d970f286f0EbAD9C3Daed6E9 |
| Attacker | 0xD3A8D0A9F55cf679fff6F277E49AfC95B49D2B07 |
| Attacker contract | 0x226923D34A10f3D54B57b9F4b685E82c6Cba968A |
| Loss | On-chain 71,851.02 USDT. PoC reconstruction 71,100.63 USDT (single-pair dump vs original multi-venue) output.txt |
| Bug class | vuln/logic/incorrect-state-transition · vuln/logic/reward-calculation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-DHC_exp/DHC_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-DHC_exp" (rewrite)

DHC (DeHealth / RedSonic-style "Award" staking) records a fixed reward in createAward with no per-award locked collateral. participateAward does not require the award to still be unclaimed: a claimed award (status 2) can be reset to status 1 by anyone who owns the position, for as little as 0–2 wei. claimAward then pays the same fixed reward again out of the shared proxy DHC balance. The live attack was four txs in one block: deploy + prime + pledge + cashout. This PoC keeps that shape as typed calls (selectors inferred from the trace; impl is unverified): 1. prime: buy DHC with 10k USDT (flash-loan stand-in), setInviter, createAward(fixed reward). 2. pledge: participateAward full amount, claimAward once (status → 2). 3. cashout: loop { participateAward(id, 2 wei); claimAward(id); } until the proxy cannot cover another reward, dump DHC→USDT, repay 10k, keep the surplus. Net ~71.1k USDT in the reconstruction (on-chain 71,851 USDT). RECONSTRUCTED from trace (impl unverified): There is no claimed[id][user] latch, no burn of the award NFT, no decrease of remaining reward budget. A finite

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-DHC_exp`: loss On-chain 71,851.02 USDT. PoC reconstruction 71,100.63 USDT (single-pair dump vs original multi-venue) output.txt; date BNB Chain / fork 120,055,459 (parent of block 120,055,460) / 2026-09-05.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/logic/reward-calculation · vuln/logic/missing-check`.
