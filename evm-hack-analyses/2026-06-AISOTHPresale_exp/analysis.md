# 2026-06 — AISOTHPresale: AISOTH Presale Exploit — Same-Tx Buy+Claim of Below-Market Inventory, Dumped Into the Live AIS/USDT Pair

**Incident summary:** 1. Presale (Presale.sol) sells AIS for USDT at a fixed administrative price of price = 35e15 (i.e. $0.035 per AIS, Presale.sol:58-59). It holds a real inventory of AIS deposited by the team, and at the fork block that inventory was 164,187.76 AIS (output.txt:1594). 2. buy(amount) credits the buyer expectedTokens[msg.sender] += amount * 1e18 / price (Presale.sol:151-168) and claim() then transfers that AIS out in the same transaction — there is no vesting, no lockup, and no per-block / same-tx guard (Presale.sol:172-194). claimEnabled was already true. 3. The catch is the price gap. On the open market the AIS/USDT pair 0x9efB2E8B… priced AIS at roughly $0.226 (USDT reserve 59,531.01 / AIS reserve 103,288.22, output.txt:1671). The presale was handing out the same token at $0.035 — about a 6.4× discount. Anyone who could buy at presale price and immediately sell at market price banked the spread. 4. The attacker needed no capital of their own. They flash-swapped 5,746.57 USDT (5746571552442874036763 wei, output.txt:1597) out of the USDT/WBNB pair 0x16b9a82…, sized to exactly presaleAisB

**Loss: 30,314.76 USDT profit to the attacker (30314760842915494215340 wei), extracted from the AIS/USDT PancakeSwap pair by round-tripping below-market presale inventory.** Bug class: **vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition · vuln/dos/init-constraint**.

| Field | Value |
|---|---|
| Date | BSC / 102,408,283 / June 2026 |
| Chain / block | BSC / 102,408,283 / June 2026 |
| Vulnerable contract | Presale — 0x796C5E8cA10010654DafAeF096bd1F4a7ad87672 |
| Victim / pool | AIS/USDT PancakeV2 pair — 0x9efB2E8BA06eB5981034f6e01350af041983e763 |
| Attacker | 0x627DF72cC3FA38C475A414e65CdECE09b2b177AF |
| Attacker contract | 0x2078b0d64ede277d65bdf0272f64aef2a954deab |
| Attack tx | 0x11462984d7f5663db9cf95c07c6cd9ff91f5b2d6616268e8dd6a3013e190248c |
| Loss | 30,314.76 USDT profit to the attacker (30314760842915494215340 wei), extracted from the AIS/USDT PancakeSwap pair by round-tripping below-market presale inventory |
| Bug class | vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition · vuln/dos/init-constraint |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-AISOTHPresale_exp/AISOTHPresale_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-AISOTHPresale_exp" (rewrite)

1. Presale (Presale.sol) sells AIS for USDT at a fixed administrative price of price = 35e15 (i.e. $0.035 per AIS, Presale.sol:58-59). It holds a real inventory of AIS deposited by the team, and at the fork block that inventory was 164,187.76 AIS (output.txt:1594). 2. buy(amount) credits the buyer expectedTokens[msg.sender] += amount * 1e18 / price (Presale.sol:151-168) and claim() then transfers that AIS out in the same transaction — there is no vesting, no lockup, and no per-block / same-tx guard (Presale.sol:172-194). claimEnabled was already true. 3. The catch is the price gap. On the open market the AIS/USDT pair 0x9efB2E8B… priced AIS at roughly $0.226 (USDT reserve 59,531.01 / AIS reserve 103,288.22, output.txt:1671). The presale was handing out the same token at $0.035 — about a 6.4× discount. Anyone who could buy at presale price and immediately sell at market price banked the spread. 4. The attacker needed no capital of their own. They flash-swapped 5,746.57 USDT (5746571552442874036763 wei, output.txt:1597) out of the USDT/WBNB pair 0x16b9a82…, sized to exactly presaleAisB

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-AISOTHPresale_exp`: loss 30,314.76 USDT profit to the attacker (30314760842915494215340 wei), extracted from the AIS/USDT PancakeSwap pair by round-tripping below-market presale inventory; date BSC / 102,408,283 / June 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition · vuln/dos/init-constraint`.
