# 2026-06 — WHALE: WHALE Exploit — Flash-Inflated AMM Reserve → Mining-Hashrate Over-Credit Drain

**Incident summary:** 1. WHALE is a deflationary BSC token bolted onto a "mining / hashrate" reward engine. Adding liquidity to the WHALE/USDT pair credits the LP-adder a hashrate balance in the sibling WHALEHashrate (hWHALE) contract, and that hashrate continuously accrues freshly-minted WHALE as mining emission. 2. The hashrate awarded for an addLiquidity is computed at settle time as hashAmount = 2 × lpDelta × currentRUsdt / currentTotalLp (src_WHALEHashrate.sol:333), using the pair's post-mint, current USDT reserve. The WHALE source even documents this as a known "self-inflation surface … bounded by 2L/R ratio" (src_WHALE.sol:288-294) — the stage-time reserve snapshot was deleted for "code simplicity." 3. The attacker borrows 7,772,960 USDT from Moolah (output.txt:1616) and takes 34,075,340 USDT out of the Pancake Infinity Vault (output.txt:1630) — together ~41.8M USDT of throw-away working capital, fully repaid in the same transaction. 4. They mint a first LP position, run PolVault.flushPol() (output.txt:1771) to advance the protocol's accounting, then dump 15,000,000 USDT into the pair via a single

**Loss: ~$3,460 — 3,460.42 USDT forwarded to the attacker EOA after repaying every borrow (output.txt:2249).** Bug class: **vuln/oracle/price-manipulation · vuln/oracle/spot-price**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork 104,744,230 / June 2026 |
| Chain / block | BSC (chainId 56) / fork 104,744,230 / June 2026 |
| Vulnerable contract | WHALE token (v8/v9) — 0xABC79B7C5a0f1fE0aC55fcB7E659D5817E530123; reward sibling WHALEHashrate 0x436C1758e9A9458b54187A2774e0Ac32De223691 |
| Victim / pool | WHALE/USDT PancakeV2 pair — 0xdD3190246D90E20EbE93378B004836dcb4Bd4D59 |
| Attacker | 0xa27eae743cd8c03e9b7c25ebf43dadbbc6df9bfa |
| Attacker contract | 0x4ce3e5dea552d1440a8cd766a13a6384ea4d1386 (PoC deploys logic at 0x6d4DCE5C6972127F4fF40354F5eFC31bF7e30719) |
| Attack tx | 0xf8f431b392a50eb997ecae2e35668d6dd4dc8568d002057600d2532e18f36d86 |
| Loss | ~$3,460 — 3,460.42 USDT forwarded to the attacker EOA after repaying every borrow (output.txt:2249) |
| Bug class | vuln/oracle/price-manipulation · vuln/oracle/spot-price |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-WHALE_exp/WHALE_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-WHALE_exp" (rewrite)

1. WHALE is a deflationary BSC token bolted onto a "mining / hashrate" reward engine. Adding liquidity to the WHALE/USDT pair credits the LP-adder a hashrate balance in the sibling WHALEHashrate (hWHALE) contract, and that hashrate continuously accrues freshly-minted WHALE as mining emission. 2. The hashrate awarded for an addLiquidity is computed at settle time as hashAmount = 2 × lpDelta × currentRUsdt / currentTotalLp (src_WHALEHashrate.sol:333), using the pair's post-mint, current USDT reserve. The WHALE source even documents this as a known "self-inflation surface … bounded by 2L/R ratio" (src_WHALE.sol:288-294) — the stage-time reserve snapshot was deleted for "code simplicity." 3. The attacker borrows 7,772,960 USDT from Moolah (output.txt:1616) and takes 34,075,340 USDT out of the Pancake Infinity Vault (output.txt:1630) — together ~41.8M USDT of throw-away working capital, fully repaid in the same transaction. 4. They mint a first LP position, run PolVault.flushPol() (output.txt:1771) to advance the protocol's accounting, then dump 15,000,000 USDT into the pair via a single

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-WHALE_exp`: loss ~$3,460 — 3,460.42 USDT forwarded to the attacker EOA after repaying every borrow (output.txt:2249); date BSC (chainId 56) / fork 104,744,230 / June 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/oracle/spot-price`.
