# 2026-09 — BeatXswapVestingOracle: BeatXswap LiquidityVestingConvert — UniV3 slot0 spot oracle

**Incident summary:** BeatSwap's LV Convert lets users deposit USDT. 75% goes to a treasury; 25% is paired with protocol-owned BTX and minted as a Pancake V3 LP. The BTX amount is sized by _calculateQuote(), which converts USDT→BTX from the 0.01% pool's live slot0 sqrtPriceX96. There is no TWAP and no sanity bound. amount1Min is 97% of that already-manipulated quote, so it cannot protect the mint. The attacker flash-borrowed ~6M BTX (Pancake Infinity) plus USDT (Moolah), dumped BTX into the V3 book to crash sqrtPriceX96, then called deposit(10_000e18) on the unlimited converter and deposit(2_000e18) on the one-time converter. At the crashed tick the converters minted LP using their own BTX reserves. Reversing the dump extracted that BTX through the pool. Live net ~63.7k USDT; SlowMist counted ~2.98M BTX / $77.5k. Teaching PoC at block 120873719: seed 150k BTX + 15k USDT, dump into the oracle pool, deposit() both victims. 163,432.97 BTX leaves the vesting contracts (output.txt). 1. Single-source spot oracle. One V3 pool's slot0 is the only price. 2. Same-block manipulability. A dump in the same transaction

**Loss: ~2.98M–3.07M BTX (~$63.7k–$77.5k). Live attacker net 63,704.84 USDT. Teaching PoC drains 163,432.97 BTX from the two vesting contracts (output.txt).** Bug class: **vuln/oracle/spot-price · vuln/oracle/single-source · vuln/oracle/price-manipulation · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | 2026-09-09 (alerted 2026-09-11) |
| Chain / block | BNB Smart Chain (chainId 56) |
| Vulnerable contract | BeatXswap / BeatSwap — LV Convert (liquidity-backed vesting) |
| Victim / pool | 0x1e647FAADb05f2124BFCcFC003EDc06D1A90bf5D LiquidityVestingConvert |
| Attacker | 0x67B2f08683A735cfE6f6E57fA86909b62218C2a1 |
| Attacker contract | 0xafF5A574941981CF7f994F2820f7FA26FE031DeD (created in the attack tx) |
| Attack tx | 0xcc71a3bb131c73462b0f25533070113a63c85e942a22e18bc945eec184eb5799 @ block 120873720 |
| Loss | ~2.98M–3.07M BTX (~$63.7k–$77.5k). Live attacker net 63,704.84 USDT. Teaching PoC drains 163,432.97 BTX from the two vesting contracts (output.txt) |
| Bug class | vuln/oracle/spot-price · vuln/oracle/single-source · vuln/oracle/price-manipulation · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-BeatXswapVestingOracle_exp/BeatXswapVestingOracle_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-BeatXswapVestingOracle_exp" (rewrite)

BeatSwap's LV Convert lets users deposit USDT. 75% goes to a treasury; 25% is paired with protocol-owned BTX and minted as a Pancake V3 LP. The BTX amount is sized by _calculateQuote(), which converts USDT→BTX from the 0.01% pool's live slot0 sqrtPriceX96. There is no TWAP and no sanity bound. amount1Min is 97% of that already-manipulated quote, so it cannot protect the mint. The attacker flash-borrowed ~6M BTX (Pancake Infinity) plus USDT (Moolah), dumped BTX into the V3 book to crash sqrtPriceX96, then called deposit(10_000e18) on the unlimited converter and deposit(2_000e18) on the one-time converter. At the crashed tick the converters minted LP using their own BTX reserves. Reversing the dump extracted that BTX through the pool. Live net ~63.7k USDT; SlowMist counted ~2.98M BTX / $77.5k. Teaching PoC at block 120873719: seed 150k BTX + 15k USDT, dump into the oracle pool, deposit() both victims. 163,432.97 BTX leaves the vesting contracts (output.txt). 1. Single-source spot oracle. One V3 pool's slot0 is the only price. 2. Same-block manipulability. A dump in the same transaction

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-BeatXswapVestingOracle_exp`: loss ~2.98M–3.07M BTX (~$63.7k–$77.5k). Live attacker net 63,704.84 USDT. Teaching PoC drains 163,432.97 BTX from the two vesting contracts (output.txt); date 2026-09-09 (alerted 2026-09-11).
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/single-source · vuln/oracle/price-manipulation · vuln/logic/price-calculation`.
