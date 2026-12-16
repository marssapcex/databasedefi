# 2023-04 — Axioma (AXT): `AxiomaPresale.buyToken()` sells at a fixed `rate/1e9` = 300 AXT per BNB while the thin AXT/WBNB pool pays 104.5 AXT/BNB at the margin — flash 32.5 WBNB, buy 9,750 AXT at the presale, dump for 53.33 WBNB: +20.83 WBNB per cycle (~$640K total)

**Incident summary:** **`AxiomaPresale`** (`0x2C25aEe99ED08A61e7407A5674BC2d1A72B5D8E3`, Solidity v0.8.17, optimizer 200 runs) sells **AXT** (`0xB6CF5b77B92a722bF34f6f5D6B1Fe4700908935E`, v0.8.16) at a **fixed, owner-set price** of `rate / 1e9` tokens per wei of BNB — at the attack time **300 AXT per BNB** (`rate = 3e11`, `buyTax = 0`). Meanwhile the AXT/WBNB PancakeSwap V2 pair `0x6a3Fa7D2C71fd7D44BF3a2890aA257F34083c90f` quoted AXT far more expensively: reserves only **14,157.67 AXT / 135.48 WBNB**, i.e. ≈ **104.5 AXT per WBNB** at the margin. The presale price is decoupled from the live AMM price, so the gap is a risk-free arbitrage.

Attack (BSC, block **27,620,320** (forked at 27,620,320), **23 April 2023**, tx `0x05eabbb665a5b99490510d0b3f93565f394914294ab4d609895e525b43ff16f2`; DODO DVM WBNB/USDT pool `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` flash loan 32.5 WBNB):
1. flash-loans **32.5 WBNB**, unwraps it to native BNB;
2. **buys AXT at the presale** with all 32.5 BNB → receives **9,750 AXT** at the stale price;
3. **dumps the 9,750 AXT** into the AXT/WBNB pool (5.5% siphoned by sell-tax, 9,213.75 AXT hits the pool) → pulls out **53.33 WBNB**;
4. repays 32.5 WBNB, keeps **+20.831130 WBNB** (~$6.4K at ~$310/BNB), repeatable until the presale's AXT inventory is exhausted; the real-world campaign drained ≈ **$640K**.

**Loss: 20.83 WBNB per PoC instance; ≈$640K total real-world campaign.** Bug class: **stale/mispriced presale (hard-coded `rate`) decoupled from the live AMM price → risk-free arbitrage**.

| Field | Value |
|---|---|
| Date | April 23, 2023 (block **27,620,320**) |
| Chain / block | BSC |
| Vulnerable contract | `AxiomaPresale` `0x2C25aEe99ED08A61e7407A5674BC2d1A72B5D8E3` (v0.8.17, opt 200) |
| Asset sold | `AXIOMATOKEN` AXT `0xB6CF5b77B92a722bF34f6f5D6B1Fe4700908935E` (v0.8.16) |
| Victim pool | AXT/WBNB pair `0x6a3Fa7D2C71fd7D44BF3a2890aA257F34083c90f` |
| Flash source | DODO DVM `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` (32.5 WBNB) |
| Attack tx | `0x05eabbb665a5b99490510d0b3f93565f394914294ab4d609895e525b43ff16f2` |
| Loss | **+20.831130 WBNB per cycle (~$640K total)** |
| Bug class | Stale presale rate vs live AMM price |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Axioma_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Axioma_exp" (rewrite)

`AxiomaPresale.buyToken()` sells at `rate/1e9` = 300 AXT/BNB, while the AXT/WBNB pool (14,157.67 AXT / 135.48 WBNB) implies ≈104.5 AXT/BNB. Flash-borrow 32.5 WBNB → buy 9,750 AXT → dump (5.5% tax) for 53.33 WBNB → repay → **+20.83 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-Axioma_exp` forks BSC at block **27,620,320**:

- PoC: DODO 32.5 WBNB → 9,750 AXT → dump for 53.33 WBNB → **+20.831130 WBNB** (tx `0x05eabbb6…16f2`).
- Registry notes: Presale v0.8.17 opt 200; classes `vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/defi/slippage`.
