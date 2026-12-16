# 2023-11 — GROK (tax token): its 24% tax auto-swap `swapTokensForEth` fires **inside `_transfer`** — mid-swap it dumps 30M GROK into the very GROK/WETH V2 pair the attacker is trading against, `sync()`-ing the reserves a second time; the outer swap then quotes a curve that no longer exists, sandwiching its own desync with two flash loans: +26.39 WETH

**Incident summary:** **`GROK`** (`0x8390a1DA07E376ef7aDd4Be859BA74Fb83aA02D5`, Solidity v0.8.20, opt 200) is a standard OpenZeppelin-derived "tax token" (9 decimals, 6.9B supply): 24% initial buy/sell tax accruing into the contract, with an automatic tax-swap **`swapTokensForEth`** (GROK.sol:272-284) dumping accrued tax back into the **same GROK/WETH Uniswap-V2 pair** (`0x69c66BeAfB06674Db41b22CFC50c34A93b8d82a2`) whenever the contract's GROK balance crosses a threshold during a sell. Because that auto-swap fires **inside `_transfer`** (lines 241-247) — i.e. in the middle of the attacker's own swap — the pair's GROK balance is mutated and `sync()`'d a second time before the outer swap settles; the reserve curve the outer swap quotes against is no longer the one its input was priced on.

Attack (Ethereum, block **18,538,678**, **Nov 10, 2023**, tx `0x3e9bcee951cdad84805e0c82d2a1e982e71f2ec301a1cbd344c832e0acaee813`; attacker EOA `0x864e656c57a5a119f332c47326a35422294db5c9`, contract `0x03e7b13bcd9b8383f403696c1494845560607eca`; flash 30 WETH from V3 pool `0x109830a1…7dAa`; 0.0634 GROK from V3 pool `0x66bA59cB…413B`):
1. flash-borrows **30 WETH** (outer) and **0.0634 GROK** (inner — seeds a fee-bearing donation);
2. sells GROK into the V2 pool; the 24% tax accrued in the GROK contract is above threshold, so `swapTokensForEth` fires and dumps **30M GROK** into the pool *during* the swap, pulling **30.5 WETH** out to the tax wallet;
3. rides the reserve desync: buys GROK back, sells again into the now-mispriced reserves;
4. repays 30.003 WETH + 0.0006 GROK → keeps **≈ +26.39 WETH (~$50K)**.

**Loss: ~$50K (26.39 WETH).** Bug class: **fee-on-transfer token whose contract-internal tax auto-swap re-enters its own AMM pool mid-swap, desyncing reserves and enabling self-arbitrage**.

| Field | Value |
|---|---|
| Date | Nov 10, 2023 (block **18,538,678**) |
| Chain / block | Ethereum |
| Vulnerable contract | `GROK` `0x8390a1DA07E376ef7aDd4Be859BA74Fb83aA02D5` (v0.8.20, opt 200) |
| Victim pool | GROK/WETH V2 pair `0x69c66BeA…82a2` |
| Flash-loan sources | WETH V3 `0x109830a1…7dAa`; GROK/WETH V3 `0x66bA59cB…413B` |
| Attacker | EOA `0x864e656c…b5c9` / contract `0x03e7b13b…7eca` |
| Attack tx | `0x3e9bcee951cdad84805e0c82d2a1e982e71f2ec301a1cbd344c832e0acaee813` |
| Loss | **+26.39 WETH (~$50K)** |
| Bug class | Tax auto-swap reenters own pool mid-swap |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *grok_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "grok_exp" (rewrite)

Sell → `swapTokensForEth` fires mid-swap (30M GROK → 30.5 WETH) → reserve desync → re-trade → **+26.39 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-grok_exp` forks Ethereum at block **18,538,678**:

- PoC: 30 WETH flash; tax swap dumps 30M GROK for 30.5 WETH during the swap; net **≈ +26.39 WETH** (tx `0x3e9bcee9…e813`).
- Registry notes: classes `vuln/reentrancy/cross-function · vuln/defi/fee-manipulation`.
