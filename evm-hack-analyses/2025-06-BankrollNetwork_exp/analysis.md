# 2025-06 — BankrollNetwork Stack (BSC): `distribute()` drips `dividendBalance_ × 2% / 86400` per second multiplied by **`now − lastPayout`** — stale for 62.79 days — so `donatePool(1000 WBNB)` + `buy(240 WBNB)` turns the whole donation into `profitPerShare_` in one block, almost all to the new dominant holder: 24.586 WBNB

**Incident summary:** `BankrollNetworkStack` (`0xAdEfb902CaB716B8043c5231ae9A50b8b4eE7c4e`, BSC, Solidity v0.6.8, optimizer off; a fork of the *X-Perpetual/Bankroll* "drip" family). Donations go into `dividendBalance_`, and **`distribute()`** (:875-898) moves `dividendBalance_ × 2% / 86400 × (now − lastPayout)` into the global `profitPerShare_` accumulator. The contract had been **dormant for 62.79 days** (`lastPayout` 5,425,032 s stale). `donatePool` neither mints shares nor calls `distribute()` — and `buy` calls `distribute()` at its **end** (reward-accounting flaw; incorrect state transition).

Attack (BSC, block **51,715,418**, **2025-06-19 07:14:49 UTC**, tx `0x7226b3947c7e8651982e5bd777bca52d03ea31d19b515dec123595a4435ae22c`; attacker EOA `0x2dEa406bb3bEA68D6bE8d9Ef0071fDf63082fB52`, contract `0xe63A5C681cACb8484C8a989cFDd41b8e3b7a2bE2`; PancakeSwap WBNB/USDT flash `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`):
1. flash-borrows **2,000 WBNB**;
2. inside the `pancakeCall` callback: `donatePool(1000 WBNB)` — no shares, no `distribute()`;
3. `buy(240 WBNB)` — mints **216 shares** (10% entry fee); at the end `distribute()` runs with 62.79-day stale `lastPayout` → `1000 × 2%/86400 × 5.4M` exceeds the whole `dividendBalance_`, converting essentially the entire **1,000 WBNB donation** into `profitPerShare_` in one shot;
4. `tokenSupply_` was tiny and the attacker just became dominant shareholder → `myDividends()` jumps to **1,169.45 WBNB**;
5. total in 3,363.851 / total out 3,339.265 → net **+24.586 WBNB** (≈29.786 WBNB of deposits drained, less 5.2 WBNB flash fee).

**Loss: 24.586 WBNB net (29.786 WBNB of deposits).** Bug class: **reward-accounting flaw — stale `lastPayout` lets a single `donatePool` + `buy` drip a whole donation into `profitPerShare_` in one block**.

| Field | Value |
|---|---|
| Date | 2025-06-19 (block **51,715,418**) |
| Chain / block | BSC |
| Vulnerable contract | `BankrollNetworkStack` `0xAdEfb902CaB716B8043c5231ae9A50b8b4eE7c4e` (v0.6.8) |
| Flash source | PancakeSwap WBNB/USDT `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` |
| Attacker | EOA `0x2dEa406b…fB52` / contract `0xe63A5C68…2bE2` |
| Attack tx | `0x7226b3947c7e8651982e5bd777bca52d03ea31d19b515dec123595a4435ae22c` |
| Loss | **+24.586 WBNB net** |
| Bug class | Stale `lastPayout` instant drip |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-BankrollNetwork_exp/BankrollNetwork_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BankrollNetwork_exp" (rewrite)

Flash 2,000 WBNB → `donatePool(1000)` → `buy(240)` → stale 62.79-day `distribute()` drips 1,000 WBNB to attacker's shares → exit → +24.586 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-BankrollNetwork_exp` forks BSC at block **51,715,418**:

- PoC: `now − lastPayout` 5,425,032 s; in 3,363.851 / out 3,339.265; **+24.586 WBNB** (tx `0x7226b394…ae22c`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition`.
