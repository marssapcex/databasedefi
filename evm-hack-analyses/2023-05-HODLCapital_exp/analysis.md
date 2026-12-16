# 2023-05 — HODL Capital: permissionless `deliver()` shrinks `_rTotal` while `_tTotal` is untouched, so the pair's derived `balanceOf = _rOwned/rate` desyncs from its stored reserve — 75 `deliver()` + 55 `skim()` iterations pump the pair, and a 1,897.10 HODL dump returns 132.08 WETH: +2.3436 ETH

**Incident summary:** **`HODLCapital`** (`0xEdA47E13fD1192E32226753dC2261C4A14908fb7`, Solidity v0.6.12, optimizer off) is a Reflect.Finance-style token: `balanceOf(account) = _rOwned[account] / rate`, `rate ≈ _rTotal / _tTotal` (dual ledger). It exposes a **permissionless `deliver(tAmount)`** that **burns reflection value** from the caller and permanently shrinks `_rTotal` while `_tTotal` stays untouched — nudging the rate down. Because the Uniswap-V2 pair's HODL balance is *computed* (`balanceOf(pair) = _rOwned[pair] / rate`), the pair's reported balance and its internally stored `reserve` **desync**, and the AMM only enforces `x·y = k` against the *stored* reserve.

Attack (Ethereum mainnet, block **17,220,892**, 19 May 2023, tx `0xedc214a62ff6fd764200ddaa8ceae54f842279eadab80900be5f29d0b75212df`; attacker EOA `0x4e998316ec31d2f3078f8f57b952bfae54728be1`, contract `0x6943e74d1109a728f25a2e634ba3d74e9e476aed`; victim pair HODL/WETH `0x28E6cAB57d87E6F85ff650Fb0a7be9BE5e1897d4`; Aave V3 flash):
1. **borrows 140 WETH** from Aave V3;
2. **buys HODL** in tranches via Uniswap-V2 flash swaps, routing the bought HODL to a fee-excluded address `0xC9D7…55fBD`;
3. between buys, calls **`deliver()` 75 times** on attacker-held HODL and **`skim()` 55 times**: `deliver()` shrinks `_rTotal`, `skim()` pulls the pair's mismatched surplus HODL back into the reserve — pumping the pair's real balance far above its stored reserve while `k` stays nominally intact;
4. **dumps the accumulated HODL**: a single `getAmountOut(pairBalance − reserve1, reserve1, reserve0)` sells **1,897.10 HODL** for **132.08 WETH**;
5. repays Aave (140 WETH + 0.07 premium); net **+2.3436 ETH (≈$4.3K)**.

**Loss: ~2.34 ETH (≈$4.3K).** Bug class: **reflection-token (`_rTotal`) rate manipulation through a permissionless `deliver()` that desyncs the AMM pair's `balanceOf` from its stored reserves**.

| Field | Value |
|---|---|
| Date | May 19, 2023 (block **17,220,892**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `HODLCapital` `0xEdA47E13fD1192E32226753dC2261C4A14908fb7` (v0.6.12) |
| Victim pool | HODL/WETH pair `0x28E6cAB57d87E6F85ff650Fb0a7be9BE5e1897d4` |
| Attacker EOA / contract | `0x4e998316…8be1` / `0x6943e74d…6aed` |
| Attack tx | `0xedc214a62ff6fd764200ddaa8ceae54f842279eadab80900be5f29d0b75212df` |
| Loss | **+2.3436 ETH (~$4.3K)** |
| Bug class | Reflection-rate desync via `deliver()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HODLCapital_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HODLCapital_exp" (rewrite)

`deliver()` shrinks `_rTotal`; `balanceOf(pair)` grows without changing the stored reserve. Aave V3 140 WETH → buy HODL (fee-excluded recipient) → 75× `deliver()` + 55× `skim()` → sell 1,897.10 HODL for 132.08 WETH → repay → **+2.3436 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-HODLCapital_exp` forks Ethereum at block **17,220,892**:

- PoC: 140 WETH flash → 75× `deliver()` + 55× `skim()` → 1,897.10 HODL → 132.08 WETH → **+2.3436 ETH** (tx `0xedc214a6…12df`).
- Registry notes: v0.6.12 optimizer off; classes `vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/defi/slippage`.
