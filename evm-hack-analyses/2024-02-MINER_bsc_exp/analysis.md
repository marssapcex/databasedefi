# 2024-02 — MINER (ERC-X, BSC): `_update` caches both `fromBalance` and `toBalance` before writing, and writes `_balances[from] = fromBalance − value` **then** `_balances[to] = toBalance + value` — when `from == to` the second write clobbers the first, so a self-transfer **increases** the balance; `skim(pair)` makes the token transfer pair→pair of the excess, doubling the pair's stored MINER while `reserve0` stays frozen: ~50 skims then dump the phantom balance: 3.5 WBNB

**Incident summary:** **`MINER` / `ERC_X`** (`0x7C0BFb9fF0aF660D76fb2bd8865E9b49ff033045`, Solidity v0.8.24, opt 200) is an ERC404-style dual-ledger token: an ERC20 `_balances` ledger plus an NFT bitmap `_owned` with one NFT per `tokensPerNFT` (1e18), auto-minted/burned as balances cross whole-token boundaries (`ERC_X.sol:1957-1978`). Its **`_update`** (ERC_X.sol:1940-1979) caches **both** `fromBalance = _balances[from]` and `toBalance = _balances[to]` **before** writing either, then does `_balances[from] = fromBalance - value; _balances[to] = toBalance + value;`. When `from == to` (never reverted), write #2 overwrites write #1, so a **self-transfer of `value` increases the balance by `value` out of thin air**.

Attack (BSC, fork **36,111,182** (36,111,183 − 1), **Feb 13, 2024**, tx `0x15ab671c9bf918fa4b6a9eed9ccb527f32aca40e926ede2aec2c84dfa9c30512`; attacker EOA `0x031958a8137745350549fd95055398dd536a07c7`, contract `0xc9716ec1b0503316233e3bcc50853f0df6befd43`; MINER/WBNB pair `0x2BA9d4a8C41C60B71ff7Df2c3F54B008644b954e`):
1. uses PancakeSwap's `skim()` — which sends `balance − reserve` to **any address you name** — naming the **pair itself**: the token executes `transfer(pair → pair, excess)` and the bug **adds `excess` to the pair's MINER balance** while `reserve0` stays frozen;
2. each `skim` **doubles** the pair's stored MINER balance; after ~**50 skims** the pair "holds" **11.26M MINER** on the ERC20 ledger against a reserve of ~**89,980 MINER**;
3. swaps the entire phantom balance in and drains the WBNB side: **3.500751852984842483 WBNB** (~3.5 WBNB, the pool's entire WBNB).

**Loss: ~3.5 WBNB.** Bug class: **cached-balance self-transfer inflation in an ERC404 token, weaponized through PancakePair `skim()`**.

| Field | Value |
|---|---|
| Date | Feb 13, 2024 (fork **36,111,182**) |
| Chain / block | BSC |
| Vulnerable contract | `MINER` / `ERC_X` `0x7C0BFb9fF0aF660D76fb2bd8865E9b49ff033045` (v0.8.24, opt 200) |
| Victim pool | MINER/WBNB pair `0x2BA9d4a8C41C60B71ff7Df2c3F54B008644b954e` |
| Attacker | EOA `0x031958a8…07c7` / contract `0xc9716ec1…fd43` |
| Attack tx | `0x15ab671c9bf918fa4b6a9eed9ccb527f32aca40e926ede2aec2c84dfa9c30512` |
| Loss | **+3.5008 WBNB** |
| Bug class | Self-transfer `_update` clobber + skim |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MINER_bsc_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MINER_bsc_exp" (rewrite)

`skim(pair)` → pair→pair transfer clobbers debit → drains double ×50 → dump 11.26M phantom MINER → **+3.5008 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-MINER_bsc_exp` forks BSC at block **36,111,182**:

- PoC: ~50 skims, 11.26M MINER vs 89,980 reserve; end WBNB **3.500751852984842483** (tx `0x15ab671c…0512`).
- Registry notes: classes `vuln/logic/state-update · vuln/arithmetic/precision-loss`.
