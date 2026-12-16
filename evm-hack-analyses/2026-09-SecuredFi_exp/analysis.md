# 2026-09 — SecuredFi: Secured.Fi — same-block self-trade pins getMarketUnitPrice at par and drains WBTC

**Incident summary:** Secured.Fi values lending-order-book collateral from getMarketUnitPrice(). Within a block that is: unitPrice = blockTotalAmount * 10000 / blockTotalFutureValue as soon as isReliableBlock (volume ≥ minimumReliableAmount, or a fresh market). No time-weighting. The collateral path reads it isReadOnly = true, so it always takes that same-block ratio. A cross-account self-trade (two attacker contracts so LEND and BORROW do not net out) fills enough volume at par (10000) to pin the ratio. A cheaply acquired lend (unitPrice=3, huge future value per principal) is then treated as fully-backed collateral. TokenVault.withdraw pays real WBTC. Flash-loan 0.91 WBTC from Balancer (fee 0), repay, keep 0.899 WBTC. Downstream WETH swap / builder bribe omitted (not the bug). Copycat USDC drains omitted. Verified OrderBookLib (from PoC comments): Collateral reads isReadOnly = true → always the manipulated same-block ratio. 1. Same-block volume-weighted price is attacker-controlled if the attacker is both sides. 2. isReliableBlock is a volume gate, not a manipulation bound — flash liquidity clears it. 3.

**Loss: Incident ~$104K across bots. This PoC: 0.89899004 WBTC (~$72K) from TokenVault output.txt.** Bug class: **vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/oracle/missing-circuit-breaker**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,914,191 then vm.roll(25914192) / 2026-09 |
| Chain / block | Ethereum / fork 25,914,191 then vm.roll(25914192) / 2026-09 |
| Vulnerable contract | LendingMarketController 0x35e9D8e0223A75E51a67aa731127C91Ea0779Fe2 (impl / OrderBookLib.getMarketUnitPrice) |
| Victim / pool | TokenVault 0xB74749b2213916b1dA3b869E41c7c57f1db69393 |
| Attacker | MEV searcher coffeebabe 0xc0ffeebabe…0000 |
| Attack tx | 0xcd6159860783d8d481cc4bf4dceddc88acdca6bb08f6445525b2904cfd75b1da (block 25,914,192) |
| Loss | Incident ~$104K across bots. This PoC: 0.89899004 WBTC (~$72K) from TokenVault output.txt |
| Bug class | vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/oracle/missing-circuit-breaker |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-SecuredFi_exp/SecuredFi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-SecuredFi_exp" (rewrite)

Secured.Fi values lending-order-book collateral from getMarketUnitPrice(). Within a block that is: unitPrice = blockTotalAmount * 10000 / blockTotalFutureValue as soon as isReliableBlock (volume ≥ minimumReliableAmount, or a fresh market). No time-weighting. The collateral path reads it isReadOnly = true, so it always takes that same-block ratio. A cross-account self-trade (two attacker contracts so LEND and BORROW do not net out) fills enough volume at par (10000) to pin the ratio. A cheaply acquired lend (unitPrice=3, huge future value per principal) is then treated as fully-backed collateral. TokenVault.withdraw pays real WBTC. Flash-loan 0.91 WBTC from Balancer (fee 0), repay, keep 0.899 WBTC. Downstream WETH swap / builder bribe omitted (not the bug). Copycat USDC drains omitted. Verified OrderBookLib (from PoC comments): Collateral reads isReadOnly = true → always the manipulated same-block ratio. 1. Same-block volume-weighted price is attacker-controlled if the attacker is both sides. 2. isReliableBlock is a volume gate, not a manipulation bound — flash liquidity clears it. 3.

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-SecuredFi_exp`: loss Incident ~$104K across bots. This PoC: 0.89899004 WBTC (~$72K) from TokenVault output.txt; date Ethereum / fork 25,914,191 then vm.roll(25914192) / 2026-09.
- Registry classes: `vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/oracle/missing-circuit-breaker`.
