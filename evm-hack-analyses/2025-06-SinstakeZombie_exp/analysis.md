# 2025-06 — SinstakeNetworkZombie (BSC): `donatePool()` raises `dividendBalance_` **and** `profitPerShare_` before any time-lock — flash-borrow ZOMBIE from the ZOMBIE/WBNB pair, donate a slice, buy the dominant share, `sell`/`withdraw` the fresh donation, return the loan and dump the excess: +1.1017 WBNB

**Incident summary:** `SinstakeNetworkZombie` (`0x7314729D691fD074DBbA03ca3c6eF3BE61b31D34`, BSC, Solidity `^0.6.12`, Ownable/Pausable "dividend yield" pool for ZOMBIE `0xe2a6428fD332287b0470965e16350d3CC1736e3e`) tracks internal dividend shares in `tokenBalanceLedger_`, `tokenSupply_`, a `dividendBalance_` pool and a `profitPerShare_` accumulator (magnitude 2^64) with `payoutsTo_` watermarks. **The fatal design choice: `donatePool()` raises `dividendBalance_` and `profitPerShare_` (via the `distribute()` following every state-changing action) with no time-lock** — any incoming token transfer is treated as organic yield shareable pro-rata over all existing holders (incorrect order of operations / fee manipulation / spot price).

Attack (BSC, fork block **51,737,496**, **2025-06-19**, tx `0x8b8e655c0ab0cd400e23e6d6a935aa23226a8a060bb37f40663f2d81ee63b94f`; attacker EOA `0xc49f2938327aa2cdc3f2f89ed17b54b3671f05de`, contract `0xd599588b08eb167ee455f4bdac46fe162e7a6515`):
1. flash-borrows a large ZOMBIE principal from the ZOMBIE/WBNB BSCswap pair;
2. donates a slice to the dividend pool;
3. buys shares with another slice — becoming the sole/dominant holder;
4. `sell()`s the freshly minted shares, harvesting the entry-fee `allocateFees()` instant payout;
5. `withdraw()`s the donated dividend sitting in `dividendBalance_`/`profitPerShare_`;
6. repays the borrowed ZOMBIE while keeping the donated+dividend excess, and dumps that excess into the pair for WBNB;
7. entered with 0.0000092 WBNB, exited with 1.1016723 WBNB — net **1.101663174078554953 WBNB (~$705.13)**.

**Loss: ~$705.13 (1.1016 WBNB).** Bug class: **a donation that funds the dividend pool is recognized inside the same transaction**.

| Field | Value |
|---|---|
| Date | 2025-06-19 (fork block **51,737,496**) |
| Chain / block | BSC |
| Vulnerable contract | `SinstakeNetworkZombie` `0x7314729D691fD074DBbA03ca3c6eF3BE61b31D34` (^0.6.12) |
| Token | ZOMBIE `0xe2a6428fD332287b0470965e16350d3CC1736e3e` |
| Attacker | EOA `0xc49f2938…05de` / contract `0xd599588b…6515` |
| Attack tx | `0x8b8e655c0ab0cd400e23e6d6a935aa23226a8a060bb37f40663f2d81ee63b94f` |
| Loss | **+1.1016 WBNB (~$705.13)** |
| Bug class | Same-tx dividend donation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-SinstakeZombie_exp/SinstakeZombie_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "SinstakeZombie_exp" (rewrite)

Flash ZOMBIE → donate → buy shares → sell → withdraw donation → repay → dump excess → +1.1017 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-SinstakeZombie_exp` forks BSC at block **51,737,496**:

- PoC: 0.0000092 → 1.1016723 WBNB; **1.101663174078554953 WBNB** (tx `0x8b8e655c…b94f`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/defi/fee-manipulation · vuln/oracle/spot-price`.
