# 2024-12 — SlurpyCoin (BSC): the token's `_transfer` hook auto-runs `BuyOrSell()` when the **contract's own SLURPY balance** reaches 100,000 — attacker-funded, so **attacker-timed** — and on the 200th firing it flips to spend the accrued 28.66 BNB buying back & burning SLURPY **reentrantly mid-sell**, pumping the pool's WBNB reserve exactly when the attacker sells: 7.41 BNB

**Incident summary:** **`SlurpyCoin`** (`0x72c114A1A4abC65BE2Be3E356eEde296Dbb8ba4c`, BSC, Solidity v0.6.12, optimizer 200) is a SafeMoon-style "reflection + auto-liquidity" meme token (`_rOwned`/`_tOwned`, `_getRate`, tax + liquidity fee, `maxTxAmount`/`whaleCap` anti-whale limits at 784-789). Its `_transfer` hook contains **`BuyOrSell()`** (SlurpyCoin.sol:1123-1138) that fires whenever the **token contract's own SLURPY balance** reaches `numTokensToSell` (100,000 SLURPY): for the first `timeToSlurp = 200` firings it *sells* 100k SLURPY into the pool for BNB (`swapTokensForEth`); on the 200th it flips to *buying* SLURPY back with the accumulated BNB and **burning** it (`swapEthForTokens`). Two design facts make it exploitable: (1) **the attacker controls when `BuyOrSell` fires** — anyone can credit the contract with SLURPY by calling `slurpy.transfer(SLURPY_ADDR, amount)`, and the next transfer trips the `contractTokenBalance >= numTokensToSell` gate; (2) **the self-swap runs inside the caller's transaction against live reserves** — so the attacker can sandwich their trades around it, and force the expensive buy-back-and-burn to fire **reentrantly in the middle of their own sell**, inflating the pool's WBNB reserve exactly when they sell.

Attack (BSC, fork at block **44,990,634** (attack at **44,990,635**), **~Dec 18, 2024**, tx `0x6c729ee778332244de099ba0cb68808fcd7be4a667303fcdf2f54dd4b3d29051`; attacker EOA `0x132d9bbdbe718365af6cc9e43bac109a9a53b138`, contract `0x051e057ea275caf9a73578a97af6e8965e5a2349`; SLURPY/WBNB V2 pair `0x76A5a2Ef4AE2DdEAD0c8D5b704808637B414113C` starting at 16,796,897.21 SLURPY / 10.9657 WBNB; DODO DPP flash `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476`):
1. flash-borrows **40 WBNB** from DODO;
2. repeatedly buys 1.3M SLURPY from the pool (16 rounds) while feeding the contract 100k SLURPY at a time so `BuyOrSell` keeps selling 100k SLURPY into the pool for BNB — **194 times** — driving `counter` to the `timeToSlurp = 200` threshold and accruing **28.66 BNB** in the contract;
3. when `counter` hits 200, the next `BuyOrSell` flips to `swapEthForTokens`, spends the 28.66 BNB to buy 2.78M SLURPY (to the owner) and burn 2.64M — firing **reentrantly while the attacker's own 574k-SLURPY sell is in flight**, pumping the pool's WBNB reserve 32.67 → 61.33;
4. the sell clears at the pumped price; net **+7.4118 BNB** (~$3K reported).

**Loss: ~$3K (7.4118 BNB PoC).** Bug class: **token-owned AMM self-swap with attacker-controlled timing + reentrant reserve manipulation**.

| Field | Value |
|---|---|
| Date | ~Dec 18, 2024 (block **44,990,635**) |
| Chain / block | BSC |
| Vulnerable contract | `SlurpyCoin` `0x72c114A1A4abC65BE2Be3E356eEde296Dbb8ba4c` (v0.6.12) |
| Victim pool | SLURPY/WBNB V2 pair `0x76A5a2Ef4AE2DdEAD0c8D5b704808637B414113C` |
| Flash source | DODO DPP `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` |
| Attacker | EOA `0x132d9bbd…b138` / contract `0x051e057e…2349` |
| Attack tx | `0x6c729ee778332244de099ba0cb68808fcd7be4a667303fcdf2f54dd4b3d29051` |
| Loss | **+7.4118 BNB (~$3K)** |
| Bug class | Attacker-timed `BuyOrSell` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SlurpyCoin_exp* reproduction, 2024-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SlurpyCoin_exp" (rewrite)

Feed 100k SLURPY ×194 → counter hits 200 → buy-back fires inside attacker sell → sell at pumped reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-SlurpyCoin_exp` forks BSC at block **44,990,634**:

- PoC: 40 WBNB DODO flash; pool 32.67 → 61.33 WBNB; **+7.4118 BNB** (tx `0x6c729ee7…9051`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/oracle/price-manipulation`.
