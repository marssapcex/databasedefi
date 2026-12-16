# 2026-09 — MUS: Mutual Uniting System (MUS) — a first-deposit bonus is paid twice and never capped, so a fresh deposit-withdraw returns more ETH than it put…

**Incident summary:** 1. MUS is a "pack"/round Ponzi-matrix contract. deposit{value: D}() and withdraw(uint256,uint256,bool) are permissionless — no owner/caller check anywhere. 2. For a fresh depositor against a funded pack round, deposit{value: D}() does two things with the same first-deposit bonus: it (a) immediately CALLs an ETH refund R back to the caller *inside* deposit(), and (b) mints the caller a MUS allocation that withdraw() can redeem for additional ETH W. 3. withdraw() pays W without any invariant capping (R + W) at D. With the round funded, R + W > D, so a single back-to-back deposit → withdraw from a fresh address nets positive, drained out of the pool's standing ETH plus the same-block deposits the round redistributes. 4. Exact cycle-1 numbers (reproduced to the wei): D = 53.355703172210117028, R = 32.253522567601017211, W = 21.502348378400678141, so R + W = 53.755870946001695352 > D and net = 0.400167773791578324 ETH. MUS even logs these in its own Deposit event (output.txt:1574). 5. The attacker scaled it by repeating from many fresh CREATE'd sub-addresses (16 per tx) and recycling the

**Loss: 0.400167773791578324 ETH net over-extraction for one fresh deposit-withdraw cycle — reproduced to the wei. The first sample tx ran 16 such cycles and forwarded ~5.947513 ETH to the attacker EOA; MUS's standing ETH went f.** Bug class: **vuln/logic/reward-calculation · vuln/logic/missing-check · vuln/access-control/missing-auth**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / fork 26,087,602 at the pre-tx-138 state (prestate snapshot) / 2026-09-30 03:27:35 UTC |
| Chain / block | Ethereum (chainId 1) / fork 26,087,602 at the pre-tx-138 state (prestate snapshot) / 2026-09-30 03:27:35 UTC |
| Vulnerable contract | MUS "Mutual Uniting System" 0x9bDF81e6066D32764b7E75a1b5577237e06d9364 — unverified bytecode (symbol MUS, name Mutual Uniting System, 14 decimals, ~9,897 runtime bytes). deposit() and withdraw(uint256,uint256,bool) are the vulnerable functions. |
| Attacker | 0x1a083ADf234a8f67ad65A9B9B616853ACf5998E5 |
| Attacker contract | 0xD1a7A2A3c27962E80E9B6B46D54094F93267e988 (clones 16 fresh minimal-proxy sub-addresses, one deposit-withdraw cycle each) |
| Attack tx | 0xfe28118e48c64b275b587c90da472fc13b8c3dbed9d3cded1e18c1e7a7fc0392 (block 26087602, idx 138, 16 cycles). Siblings: 0xaa172fcaa4800b14826daed1a78c9d6dcd8f26ae45ce5f31786d55768b709ec6 (16 cycles), 0x905af4e8cdaf32c183605358c97181e9ad57393bd4ed1d945baf6d6eebe983fe. |
| Loss | 0.400167773791578324 ETH net over-extraction for one fresh deposit-withdraw cycle — reproduced to the wei. The first sample tx ran 16 such cycles and forwarded ~5.947513 ETH to the attacker EOA; MUS's standing ETH went from 5.335155071161390070 (parent block) → 13.854604425661360100 (just before the attack tx, inflated by same-block legit deposits) → 0 by the end of the attack block. |
| Bug class | vuln/logic/reward-calculation · vuln/logic/missing-check · vuln/access-control/missing-auth |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-MUS_exp/MUS_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-MUS_exp" (rewrite)

1. MUS is a "pack"/round Ponzi-matrix contract. deposit{value: D}() and withdraw(uint256,uint256,bool) are permissionless — no owner/caller check anywhere. 2. For a fresh depositor against a funded pack round, deposit{value: D}() does two things with the same first-deposit bonus: it (a) immediately CALLs an ETH refund R back to the caller *inside* deposit(), and (b) mints the caller a MUS allocation that withdraw() can redeem for additional ETH W. 3. withdraw() pays W without any invariant capping (R + W) at D. With the round funded, R + W > D, so a single back-to-back deposit → withdraw from a fresh address nets positive, drained out of the pool's standing ETH plus the same-block deposits the round redistributes. 4. Exact cycle-1 numbers (reproduced to the wei): D = 53.355703172210117028, R = 32.253522567601017211, W = 21.502348378400678141, so R + W = 53.755870946001695352 > D and net = 0.400167773791578324 ETH. MUS even logs these in its own Deposit event (output.txt:1574). 5. The attacker scaled it by repeating from many fresh CREATE'd sub-addresses (16 per tx) and recycling the

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-MUS_exp`: loss 0.400167773791578324 ETH net over-extraction for one fresh deposit-withdraw cycle — reproduced to the wei. The first sample tx ran 16 such cycles and forwarded ~5.947513 ETH to the attacker EOA; MUS's standing ETH went from 5.335155071161390070 (parent block) → 13.854604425661360100 (just before the attack tx, inflated by same-block legit deposits) → 0 by the end of the attack block.; date Ethereum (chainId 1) / fork 26,087,602 at the pre-tx-138 state (prestate snapshot) / 2026-09-30 03:27:35 UTC.
- Registry classes: `vuln/logic/reward-calculation · vuln/logic/missing-check · vuln/access-control/missing-auth`.
