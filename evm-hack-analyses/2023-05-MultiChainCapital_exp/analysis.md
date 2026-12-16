# 2023-05 — Multi-Chain Capital ($MCC): public `deliver(900 MCC)` shrinks `_rTotal` so every non-excluded holder's computed balance rises — including the Uniswap pair's — and `skim()` hands the inflated surplus to anyone: after flash-skewing the pool WETH-heavy, repeat deliver + skim and swap back for +10.22 WETH

**Incident summary:** **`MultiChainCapital`** (`0x1a7981D87E3b6a95c1516EB820E223fE979896b3`, Solidity v0.6.12, optimizer 200 runs) is a SafeMoon/RFI-style reflection token: balances are stored as reflection shares `_rOwned[account]` and displayed as `_rOwned / rate`, where `rate = _rTotal / _tTotal` (`_tTotal = 1,000,000,000,000 × 10⁹`, `_rTotal = MAX − (MAX % _tTotal)`). It exposes a **public, unrestricted `deliver()`** that subtracts `rAmount` from the caller's `_rOwned` **and from global `_rTotal`**: `_rTotal` shrinks while `_tTotal` is unchanged, so the rate falls and **everyone else's displayed balance — including the Uniswap pair's — silently grows with no transfer**. The Uniswap V2 pair caches `reserve0`/`reserve1` and exposes `skim(to)`, which sends out `balanceOf(pair) − reserve` — so `deliver()` inflates the pair's actual `balanceOf` above `reserve0`, and `skim()` withdraws the surplus for free.

Attack (Ethereum mainnet, block **17,221,445** (attack 17,221,446), 9 May 2023, tx `0xf72f1d10fc6923f87279ce6c0aef46e372c6652a696f280b0465a301a92f2e26`; attacker EOA `0x8a4571c3a618e00d04287ca6385b6b020ce7a305`, contract `0x52d74eb7C01C763219DCE713dA97EBAE8B91728E`; victim pair MCC/WETH `0xDCA79f1f78b866988081DE8a06F92b5e5D316857`; Aave V3 flash 600 WETH):
1. **flash-borrows 600 WETH** from Aave V3;
2. **swaps the pool deeply WETH-heavy** (≈99.5 MCC vs ≈607 WETH), making MCC scarce;
3. repeatedly calls **`deliver(900 MCC)`** → the pool's MCC `balanceOf` jumps ~10× (e.g. 99.5 → 995.25 MCC), then **`skim()`** harvests the ~895 MCC surplus to a helper address **for free**;
4. re-injects the harvested MCC and finally swaps it all back for WETH, draining the pool's WETH;
5. repays 600.3 WETH (0.3 premium), keeps **≈10.22 WETH** (~$19K).

**Loss: ~10.22 WETH net (~$19K).** Bug class: **reflection-token (RFI) accounting flaw — public `deliver()` inflates the global reflection rate, silently re-pricing the pool's balance, harvested via `skim()`**.

| Field | Value |
|---|---|
| Date | May 9, 2023 (block **17,221,445**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `MultiChainCapital` `0x1a7981D87E3b6a95c1516EB820E223fE979896b3` (v0.6.12, opt 200) |
| Victim pool | MCC/WETH pair `0xDCA79f1f78b866988081DE8a06F92b5e5D316857` |
| Attacker EOA / contract | `0x8a4571c3…a305` / `0x52d74eb7C01C763219DCE713dA97EBAE8B91728E` |
| Attack tx | `0xf72f1d10fc6923f87279ce6c0aef46e372c6652a696f280b0465a301a92f2e26` |
| Loss | **≈10.22 WETH (~$19K)** |
| Bug class | `deliver()` rate inflation + `skim()` surplus harvest |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MultiChainCapital_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MultiChainCapital_exp" (rewrite)

`deliver()` reduces `_rTotal` → rate falls → `balanceOf(pair)` rises above stored reserve → `skim()` pays the difference. Aave 600 WETH flash → skew pool WETH-heavy → loop deliver(900 MCC) + skim (~895 MCC each) → swap back → **+10.22 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-MultiChainCapital_exp` forks Ethereum at block **17,221,445**:

- PoC: 600 WETH flash → deliver/skim loop → swap → **≈10.22 WETH** (tx `0xf72f1d10…2e26`).
- Registry notes: v0.6.12 opt 200; classes `vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/defi/slippage`.
