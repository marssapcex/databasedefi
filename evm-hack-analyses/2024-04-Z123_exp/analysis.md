# 2024-04 — Z123 (SesameCloudToken, BSC): the project's own router calls `update(pair, amount)` → `_transfer(pair, 0x…dEaD, 2850 Z123)` + `pair.sync()` **on every sell** — burning 2,850 Z123 out of the pool per trade with no USD outflow; sell 7,125 Z123 through it 79 times in a loop so the Z123 reserve drains faster than USD: 135,290 USD

**Incident summary:** **`SesameCloudToken`** (ticker **Z123**, `0xb000f121A173D7Dd638bb080fEe669a2F3Af9760`, BSC, Solidity **v0.5.16**, optimizer 1 / 999,999) is an OpenZeppelin-style ERC20 with a custom project router (`0x6125c643a2D4A927ACd63C1185c6be902eFd5dC8`). The token exposes an `onlyMinter`-gated **`update(address pair, uint256 amount)`** (SesameCloudToken.sol:413-415) that does `_transfer(pair, 0x…dEaD, amount)` — moving Z123 **out of the liquidity pair to the burn address** without removing a wei of USD — and the project's router then calls **`pair.sync()`** immediately, forcing the pair to accept the unilaterally reduced Z123 balance as its new reserve. Because the router does `update + sync` **on every sell**, each sell through it silently destroys 2,850 Z123 of pool liquidity, breaking `x·y = k` in the seller's favor: the same fixed Z123 sell size buys back ever more USD.

Attack (BSC, block **38,077,210**, **Apr 22, 2024** ≈08:00 UTC, tx `0xc0c4e99a76da80a4cf43d3110364840151226c0a197c1728bb60dc3f1b3a6a27`; attacker EOA `0x3026C464d3Bd6Ef0CeD0D49e80f171b58176Ce32`, contract `0x61dd07ce0cecf0d7bacf5eb208c57d16bbdee168`; Z123/USD pair `0x93515A5Dbc2834D687721111d966DE472d682a47`; flash 18,000,000 USD from Pancake V3 USD/WBNB pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`):
1. **flash-loans 18,000,000 USD**;
2. **buys** 575,112 Z123 the normal way (different router), dumping a huge USD reserve into the pair;
3. **sells 7,125 Z123 back through the vulnerable router 79 times in a loop** — each sell pays USD fairly for the 6,768.75 Z123 that reach the pool, then burns 2,850 Z123 out and `sync()`s; the Z123 reserve drains faster than USD, so every identical sell pulls more USD than constant-product allows;
4. repays 18,009,000 USD (loan + 0.05% V3 fee): net **≈ +135,289.72 USD**.

**Loss: ≈135,290 USD.** Bug class: **broken AMM invariant via an asymmetric, per-swap pool-reserve burn (`update()` → `_transfer(pair, DEAD)` → `sync()`); fee-on-transfer arbitrage loop**.

| Field | Value |
|---|---|
| Date | Apr 22, 2024 (block **38,077,210**) |
| Chain / block | BSC |
| Vulnerable contract | `SesameCloudToken` `0xb000f121A173D7Dd638bb080fEe669a2F3Af9760` (v0.5.16) |
| Vector | project router `0x6125c643a2D4A927ACd63C1185c6be902eFd5dC8` |
| Victim pool | Z123/USD pair `0x93515A5Dbc2834D687721111d966DE472d682a47` |
| Attacker | EOA `0x3026C464…Ce32` / contract `0x61dd07ce…e168` |
| Attack tx | `0xc0c4e99a76da80a4cf43d3110364840151226c0a197c1728bb60dc3f1b3a6a27` |
| Loss | **+135,289.72 USD** |
| Bug class | Per-sell pool burn + `sync` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Z123_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Z123_exp" (rewrite)

Flash 18M USD → buy Z123 → 79 sells through router each burning 2,850 Z123 + `sync` → **+135,290 USD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-Z123_exp` forks BSC at block **38,077,210**:

- PoC: 79 iterations; net **≈ +135,289.72 USD** (tx `0xc0c4e99a…6a27`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
