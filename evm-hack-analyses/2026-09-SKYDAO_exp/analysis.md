# 2026-09 — SKYDAO: SKYDAO sell path — controlburn + sync() before the net credit desyncs the pair reserve

**Incident summary:** SKYDAO is a fee-on-transfer token (35% tax) paired with USDT on PancakeSwap V2. A sell (to == pair) does not just take a tax. It calls the unverified pool controller's sellToken(gross, _swapLock) while the gross amount is still intact, and only afterwards credits amount - tax to the pair (SKYDAO.sol lines 258–271). In the trace that callback sells the 35% tax for USDT, calls SKYDAO.controlburn(gross), which moves the pair's whole SKY balance to 0x…dEaD, then pair.sync(). sync reads a SKY balance of 2,854 wei and stores that as reserve1 output.txt:175. The outer _transfer then credits the net 2,535,948,812.272412882885892348 SKY output.txt:210. Real SKY balance is now ~2.536e9; stored reserve is 2,854 wei output.txt:217. pair.swap(reserve0 - 1, 0, attacker, "") passes the constant-product check against that stale reserve and sends 495,281.556845443667402613 USDT to the attacker output.txt:218. The pair's USDT side ends at 1 wei. Net of the USDT spent to buy the SKY, profit is 59,914.122896306033123040 USDT output.txt:7. [PASS] testExploit at output.txt:4. Verified source, sources/SKYD

**Loss: 183,482.883991401873856911 USDT leaves the SKYDAO/USDT pair output.txt:256. One wei of USDT remains output.txt:254. Attacker net 59,914.122896306033123040 USDT output.txt:255.** Bug class: **vuln/logic/incorrect-order-of-operations · vuln/logic/state-update · vuln/defi/price-manipulation**.

| Field | Value |
|---|---|
| Date | BNB Chain / fork parent 124,921,241 output.txt:13 / fork block.timestamp 1,790,777,005 = 2026-09-30 14:03:25 UTC (router deadline output.txt:61) |
| Chain / block | BNB Chain / fork parent 124,921,241 output.txt:13 / fork block.timestamp 1,790,777,005 = 2026-09-30 14:03:25 UTC (router deadline output.txt:61) |
| Vulnerable contract | SKYDAO 0x7eBa33c7a0e555D115277BA4Af04DFbB4F4Fa70c — verified, sources/SKYDAO_7eBa33/SKYDAO.sol |
| Victim / pool | PancakeSwap V2 SKYDAO/USDT 0x096e08ddA1E18625fFdfBae4BB65a414Aa7eC2c8 (token0 = USDT) |
| Attacker | 0x5C9214d91eA1d2D6A46F80457c25a6e7e4D56EBc |
| Attack tx | 0x8e3016674ea8e5d2ad3af422ae5328f5a1f448e6b5a93d5d773e358bd2e440eb (block 124,921,242, contract-creation; constructor ran the attack) |
| Loss | 183,482.883991401873856911 USDT leaves the SKYDAO/USDT pair output.txt:256. One wei of USDT remains output.txt:254. Attacker net 59,914.122896306033123040 USDT output.txt:255 |
| Bug class | vuln/logic/incorrect-order-of-operations · vuln/logic/state-update · vuln/defi/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-SKYDAO_exp/SKYDAO_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-SKYDAO_exp" (rewrite)

SKYDAO is a fee-on-transfer token (35% tax) paired with USDT on PancakeSwap V2. A sell (to == pair) does not just take a tax. It calls the unverified pool controller's sellToken(gross, _swapLock) while the gross amount is still intact, and only afterwards credits amount - tax to the pair (SKYDAO.sol lines 258–271). In the trace that callback sells the 35% tax for USDT, calls SKYDAO.controlburn(gross), which moves the pair's whole SKY balance to 0x…dEaD, then pair.sync(). sync reads a SKY balance of 2,854 wei and stores that as reserve1 output.txt:175. The outer _transfer then credits the net 2,535,948,812.272412882885892348 SKY output.txt:210. Real SKY balance is now ~2.536e9; stored reserve is 2,854 wei output.txt:217. pair.swap(reserve0 - 1, 0, attacker, "") passes the constant-product check against that stale reserve and sends 495,281.556845443667402613 USDT to the attacker output.txt:218. The pair's USDT side ends at 1 wei. Net of the USDT spent to buy the SKY, profit is 59,914.122896306033123040 USDT output.txt:7. [PASS] testExploit at output.txt:4. Verified source, sources/SKYD

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-SKYDAO_exp`: loss 183,482.883991401873856911 USDT leaves the SKYDAO/USDT pair output.txt:256. One wei of USDT remains output.txt:254. Attacker net 59,914.122896306033123040 USDT output.txt:255; date BNB Chain / fork parent 124,921,241 output.txt:13 / fork block.timestamp 1,790,777,005 = 2026-09-30 14:03:25 UTC (router deadline output.txt:61).
- Registry classes: `vuln/logic/incorrect-order-of-operations · vuln/logic/state-update · vuln/defi/price-manipulation`.
