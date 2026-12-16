# 2025-08 — YuliAI buyback desk (BSC): `sellToken(amount)` prices YULIAI from the **live PancakeSwap V3 spot via `QuoterV2.quoteExactInputSingle`** — flash-borrow 200,000 USDT, pump the thin pool ~8.6×, call `sellToken` 35× at the inflated quote: 78,799.93 USDT

**Incident summary:** The unverified contract `0x8262325Bf1d8c3bE83EB99f5a74b8458Ebb96282` (BSC) is a **YULIAI buyback desk**: anyone calls `sellToken(amount)` to sell YULIAI (`0xDF54ee636a308E8Eb89a69B6893efa3183C2c1B5`, vanilla OZ ERC20 v0.8.22) to it, and it pays **USDT computed from the live YULIAI/USDT PancakeSwap V3 0.5% pool `0xa687C7B3c2Cf6AdAEF0c4eDAB234c55b88e01333` (fee tier 10000) spot**, calling `QuoterV2` (`0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997`) `quoteExactInputSingle(YULIAI → USDT)` and paying ~95% of the quote (5% fee). **The price comes straight from the instantaneous V3 spot of a low-liquidity pool** (spot-price oracle manipulation / flash loan). `QuoterV2` is a static simulation that reverts internally and doesn't move the pool, so every loop iteration is quoted at the same inflated price.

Attack (BSC, fork at **57,432,055** (attack block **57,432,056**), **2025-08-13**, tx `0xeab946cfea49b240284d3baef24a4071313d76c39de2ee9ab00d957896a6c1c4`; attacker EOA `0x26f8bf8a772b8283bc1ef657d690c19e545ccc0d`, contract `0xd6b9ee63c1c360d1ea3e4d15170d20638115ffaa`; Moolah 0-fee flash `0x8F73b65B4caAf64FBA2aF91cC5D4A2A1318E5D8C`):
1. flash-borrows **200,000 USDT** from Moolah;
2. buys YULIAI with all 200k USDT — pushing spot from **0.003523 → 0.030416 USDT/YULIAI (~8.6×)**, receiving 19,127,762 YULIAI;
3. calls `sellToken(95,638 YULIAI)` **35 times** — each quoted at the inflated price (~2,852 gross / **2,709.89 USDT net** each); the 36th call reverts on USDT float exhaustion, caught by try/catch;
4. dumps the remaining 15,780,403 YULIAI back for **183,953 USDT**; repays the 200k loan;
5. total in 278,799.93 → **net +78,799.93 USDT (~$78,800)**.

**Loss: ~$78,800 (78,799.93 USDT).** Bug class: **spot-price oracle manipulation — buyback prices a token off a single-block DEX spot price**.

| Field | Value |
|---|---|
| Date | 2025-08-13 (block **57,432,056**) |
| Chain / block | BSC |
| Vulnerable contract | YULIAI buyback `0x8262325Bf1d8c3bE83EB99f5a74b8458Ebb96282` (unverified) |
| Priced pool | YULIAI/USDT V3 0.5% `0xa687C7B3c2Cf6AdAEF0c4eDAB234c55b88e01333` |
| Quoter | PancakeSwap QuoterV2 `0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997` |
| Attacker | EOA `0x26f8bf8a…cc0d` / contract `0xd6b9ee63…ffaa` |
| Attack tx | `0xeab946cfea49b240284d3baef24a4071313d76c39de2ee9ab00d957896a6c1c4` |
| Loss | **+78,799.93 USDT (~$78,800)** |
| Bug class | V3 spot-priced buyback |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-YuliAI_exp/YuliAI_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "YuliAI_exp" (rewrite)

Moolah flash 200k USDT → pump YULIAI ~8.6× → 35× `sellToken` at inflated quote (2,709.89 each) → dump rest → +78,799.93 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-YuliAI_exp` forks BSC at block **57,432,055**:

- PoC: 35 sells × 2,709.889513 USDT; total in 278,799.93; **+78,799.93 USDT** (tx `0xeab946cf…c1c4`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
