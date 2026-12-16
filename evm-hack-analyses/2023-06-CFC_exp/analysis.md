# 2023-06 — CFC: on every sell the token mutates the pair's own CFC balance (`_tOwned[pair] -= sellAmount`) and calls `pair.sync()` — reserve falls far below actual balance, and a 19× `transfer → skim` loop harvests the surplus until the CFC reserve is ~9 wei, then one swap takes the whole 3,766 SAFE side: +6,124.40 USDT

**Incident summary:** **`CFC`** (`0xdd9B223AEC6ea56567A62f21Ff89585ff125632c`, Solidity v0.8.18, optimizer off) is a "tax + dividend" BEP20 whose `_transfer` runs an internal `sync()` on every **sell** (any transfer to the pair, CFC/SAFE pair `0x595488F902C4d9Ec7236031a1D96cf63b0405CF0`, token0 SAFE `0x4d7Fa587…18a1`, token1 CFC). The helper directly mutates the pair's CFC balance — `_tOwned[uniswapV2Pair] -= sellAmount`, moving 95% of the sold amount to `mineAdd`/`0xdead` — and calls the real `pancakePair.sync()` so the pair adopts the reduced balance as its reserve (lines 756-769). **The token destroys CFC sitting inside the pair, on the pair's behalf, on every sell.** A Uniswap-V2 pair trusts that `token.balanceOf(pair)` only changes via swaps/mints/burns; CFC breaks that trust, letting anyone engineer a persistent gap between actual balance and recorded reserve and sweep it with permissionless `skim()`.

Attack (BSC, block **29,116,478**, June 2023, tx `0xa3c130ed8348919f73cbefce0f22d46fa381c8def93654e391ddc95553240c1e`; attacker contract `0x8213e87bb381919b292ace364d97d3a1ee38caa4`; 5 chained DODO `DPPOracle` flash loans of BEP20USDT):
1. **seeds** itself with SAFE (13,000 USDT → 2,515 SAFE on another pair);
2. **flash-borrows ~41,922 CFC** from the CFC/SAFE pair via a low-level `swap()`, repays with the 2,515 SAFE, holding ~39,826 CFC;
3. runs a **`transfer → skim` loop 19 times**: each `CFC.transfer(pair, …)` fires the self-`sync()`, shrinking the pair's CFC reserve below its real balance; `CakeLP.skim(attacker)` ships the surplus CFC out;
4. with the CFC reserve at **~9 wei**, a single swap of ~800 CFC pulls out the **whole 3,766 SAFE reserve**;
5. re-mints LP to grab protocol-fee LP, swaps SAFE → BEP20USDT, repays the five flash loans; net **+6,124.40 USDT**.

**Loss: +6,124.40 USDT in this tx (SlowMist reported ~$16K total across the incident).** Bug class: **token tampers with its own AMM reserve (`_tOwned[pair] -= …` + `pair.sync()`), creating a `balance > reserve` gap harvested via `skim()`**.

| Field | Value |
|---|---|
| Date | June 2023 (fork block **29,116,478**) |
| Chain / block | BSC |
| Vulnerable contract | `CFC` `0xdd9B223AEC6ea56567A62f21Ff89585ff125632c` (v0.8.18) |
| Victim pool | CFC/SAFE pair `0x595488F902C4d9Ec7236031a1D96cf63b0405CF0` (v0.5.16) |
| Tokens | SAFE `0x4d7Fa587…18a1`, CFC, BEP20USDT `0x55d39832…7955` |
| Attacker contract | `0x8213e87bb381919b292ace364d97d3a1ee38caa4` |
| Attack tx | `0xa3c130ed8348919f73cbefce0f22d46fa381c8def93654e391ddc95553240c1e` |
| Loss | **+6,124.40 USDT (~$16K total)** |
| Bug class | Self-`sync()` reserve mutation + `skim()` drain |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CFC_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CFC_exp" (rewrite)

Sell hook decrements `_tOwned[pair]` and `sync()`s. Flash 41,922 CFC → 19× (transfer → skim) → reserve ~9 wei → swap ~800 CFC for 3,766 SAFE → **+6,124.40 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-CFC_exp` forks BSC at block **29,116,478**:

- PoC: 5 DODO flash loans → 19× transfer/skim → swap → **+6,124.40 USDT** (tx `0xa3c130ed…0c1e`).
- Registry notes: CFC v0.8.18 opt off; classes `vuln/oracle/price-manipulation · vuln/logic/state-update · vuln/defi/slippage`.
