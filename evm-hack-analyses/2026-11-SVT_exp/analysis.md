# 2026-11 — SVT: taxed sells burn the pair's own reserve

**Incident summary:** On every taxed sell, SVT's _burnFromPool reduces the pair's SVT balance by up to 3% and calls pair.sync(). The WBNB reserve is untouched, so the spot price of SVT rises by the burn alone. The seller can skim the tokens just sold, sweep them back out of the router, and repeat. After 185 rounds the pair's SVT reserve sits near its 100 SVT floor while it still holds about 103 WBNB. Dumping the stock takes that WBNB. The reproduction flash-borrows 112.499 WBNB, buys the stock through the router so the transfer is not classified as a buy, runs the burn loop, and dumps. The Playground, which buys its 1 SVT LP seed instead of being dealt it, keeps 102.437753057556076163 WBNB and leaves the pool under 1 WBNB. The Foundry suite logs 102.437715467240565497 WBNB. _burnFromPool is called from the sell-fee path. It lowers the pair's SVT balance and then calls sync(), which writes that lower balance into the reserves. The WBNB side is not updated. The buy path has a guard that the pair's WBNB balance must already exceed its reserve, which stops a flash swap from being classified as a buy. That gua

**Loss: ~$56.7K. Playground gain 102.437753057556076163 WBNB. Suite log 102.437715467240565497 WBNB. Pool WBNB left: under 1..** Bug class: **vuln/defi/reserve-manipulation · vuln/logic/fee-on-transfer**.

| Field | Value |
|---|---|
| Date | BNB Chain, block 135822760 (one block before the transaction), 2026-11-27 |
| Chain / block | BNB Chain, block 135822760 (one block before the transaction), 2026-11-27 |
| Vulnerable contract | SVT 0x8346dE321D8a9984d047DBef7110a133F631A074 |
| Victim / pool | SVT 0x8346dE321D8a9984d047DBef7110a133F631A074, pair 0x696827A935346A7448f2d6fEf502F2e48be54962 |
| Attack tx | https://bscscan.com/tx/0x5874209ca88a6279a8f6251571f8645405032fc73ad8cb6f532506f0a3234f83 |
| Loss | ~$56.7K. Playground gain 102.437753057556076163 WBNB. Suite log 102.437715467240565497 WBNB. Pool WBNB left: under 1. |
| Bug class | vuln/defi/reserve-manipulation · vuln/logic/fee-on-transfer |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-SVT_exp/SVT_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-SVT_exp" (rewrite)

On every taxed sell, SVT's _burnFromPool reduces the pair's SVT balance by up to 3% and calls pair.sync(). The WBNB reserve is untouched, so the spot price of SVT rises by the burn alone. The seller can skim the tokens just sold, sweep them back out of the router, and repeat. After 185 rounds the pair's SVT reserve sits near its 100 SVT floor while it still holds about 103 WBNB. Dumping the stock takes that WBNB. The reproduction flash-borrows 112.499 WBNB, buys the stock through the router so the transfer is not classified as a buy, runs the burn loop, and dumps. The Playground, which buys its 1 SVT LP seed instead of being dealt it, keeps 102.437753057556076163 WBNB and leaves the pool under 1 WBNB. The Foundry suite logs 102.437715467240565497 WBNB. _burnFromPool is called from the sell-fee path. It lowers the pair's SVT balance and then calls sync(), which writes that lower balance into the reserves. The WBNB side is not updated. The buy path has a guard that the pair's WBNB balance must already exceed its reserve, which stops a flash swap from being classified as a buy. That gua

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-SVT_exp`: loss ~$56.7K. Playground gain 102.437753057556076163 WBNB. Suite log 102.437715467240565497 WBNB. Pool WBNB left: under 1.; date BNB Chain, block 135822760 (one block before the transaction), 2026-11-27.
- Registry classes: `vuln/defi/reserve-manipulation · vuln/logic/fee-on-transfer`.
