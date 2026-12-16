# 2026-06 — AIDC: AIDCToken sell-burn drains the AMM pair reserve — deflation logic burns tokens from the LP without a counterpart

**Incident summary:** AIDC is an ERC-20 ("AI Data Credit") with a custom AMM tax. On every non-whitelisted sell into the PancakeSwap V2 AIDC/WBNB pair, _sellTransfer does not actually burn any tokens — it only adds amount * 3000 / 10000 to a global accumulatedBurnAmount ledger (flatten.sol:470-471). That debt is settled later by _executeAccumulatedBurn, which burns accumulatedBurnAmount AIDC directly out of the pair's balance to 0xdEaD and calls pair.sync() (flatten.sol:643-655). The burn fires from inside _update on any non-pair-involving transfer (the _executeAccumulatedBurn() call at flatten.sol:459-460). The net effect: every sell moves the AIDC reserve of the pair down without a corresponding WBNB movement, decoupling the reserves from the LP's actual holdings and driving the AIDC price (WBNB per AIDC) up. The attacker (i) flash-borrowed 200 WBNB from a Pancake V3 pool, (ii) bought AIDC cheaply into the router, (iii) repeatedly sold AIDC into the pair through a fresh helper contract each iteration to bypass the per-address lastSellBlock sell cooldown, each sell accumulating 30% of the sold amount as

**Loss: ~220.13 WBNB (≈ $132k at BNB ≈ $600).** Bug class: **vuln/logic/incorrect-order-of-operations · vuln/oracle/price-manipulation · vuln/logic/state-update · vuln/defi/fee-manipulation**.

| Field | Value |
|---|---|
| Date | BSC / 106,926,103 / 2026-06 |
| Chain / block | BSC / 106,926,103 / 2026-06 |
| Vulnerable contract | AIDCToken — 0x5021d71859f81b4c905b573591db8f9cc4a0c6fe |
| Victim / pool | +321.226 |
| Attacker | 0x89eb2c99e970d831525c7a52badc290afa116b63 |
| Attacker contract | 0x26f625738019a1d710b074b23714d1538a151de4 (historical; reconstructed in PoC) |
| Attack tx | 0x66960f7febf399fa8bd94904398f535c500f4f575dbf025de7b9ab450342645e |
| Loss | ~220.13 WBNB (≈ $132k at BNB ≈ $600) |
| Bug class | vuln/logic/incorrect-order-of-operations · vuln/oracle/price-manipulation · vuln/logic/state-update · vuln/defi/fee-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-AIDC_exp/AIDC_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-AIDC_exp" (rewrite)

AIDC is an ERC-20 ("AI Data Credit") with a custom AMM tax. On every non-whitelisted sell into the PancakeSwap V2 AIDC/WBNB pair, _sellTransfer does not actually burn any tokens — it only adds amount * 3000 / 10000 to a global accumulatedBurnAmount ledger (flatten.sol:470-471). That debt is settled later by _executeAccumulatedBurn, which burns accumulatedBurnAmount AIDC directly out of the pair's balance to 0xdEaD and calls pair.sync() (flatten.sol:643-655). The burn fires from inside _update on any non-pair-involving transfer (the _executeAccumulatedBurn() call at flatten.sol:459-460). The net effect: every sell moves the AIDC reserve of the pair down without a corresponding WBNB movement, decoupling the reserves from the LP's actual holdings and driving the AIDC price (WBNB per AIDC) up. The attacker (i) flash-borrowed 200 WBNB from a Pancake V3 pool, (ii) bought AIDC cheaply into the router, (iii) repeatedly sold AIDC into the pair through a fresh helper contract each iteration to bypass the per-address lastSellBlock sell cooldown, each sell accumulating 30% of the sold amount as

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-AIDC_exp`: loss ~220.13 WBNB (≈ $132k at BNB ≈ $600); date BSC / 106,926,103 / 2026-06.
- Registry classes: `vuln/logic/incorrect-order-of-operations · vuln/oracle/price-manipulation · vuln/logic/state-update · vuln/defi/fee-manipulation`.
