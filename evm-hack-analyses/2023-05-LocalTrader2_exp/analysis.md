# 2023-05 — LocalTrader2 (LCT, variant 2): the LCT live-price oracle (`TransparentUpgradeableProxy` `0x303554…1a41`) exposes unprotected `storeConstructor` (slot 0 = owner) and `setPrice` (slot 3 = price) — set the price to 1 wei, spend 32,650,797 wei on `buyTokens()` to take the exchange's entire 32.65M LCT inventory, dump it for 383.24 WBNB

**Incident summary:** **`LCTExchange`** (`0xcE3e12bD77DD54E20a18cB1B94667F3E697bea06`, Solidity v0.8.3) prices LCT sales from an external "live price" oracle: `tokenAmount = (msg.value / getLivePriceFromInheritance()) * 1e18`. That oracle is a `TransparentUpgradeableProxy` at `0x303554d4D8Bd01f18C6fA4A8df3FF57A96071a41` (impl `0x312DC37075646c7e0DBA21DF5BdFe69E76475fdc`, v0.8.9 opt 1) whose implementation exposes **two state-setting functions with no access control**: selector `0xb5863c10` (`storeConstructor(address)`) writes **slot 0** (the oracle owner), and selector `0x925d400c` writes **slot 3** (the token price returned by `getTokenPrice()`).

Attack (BSC, 23 May 2023, blocks 28,460,897–28,461,207; txs `0x57b589f631f8ff20e2a89a649c4ec2e35be72eaecf155fdfde981c0fec2be5ba` — set owner, `0xbea605b238c85aabe5edc636219155d8c4879d6b05c48091cf1f7286bd4702ba` — set price, and the `buyTokens` tx; attacker EOA `0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE`; token LCT `0x5C65BAdf7F97345B7B92776b22255c973234EfE7`; LCT/WBNB pair `0x64b266Cd63fF3239E6491d6c2c58A5B8552c8724`):
1. **overwrites the owner** (slot 0) with their own address (`0xB06a05…` → `0x0567F2…`);
2. **overwrites the price** (slot 3) from `46,280,000,000,000` wei (0.00004628 BNB/LCT) down to **1 wei**;
3. **calls `LCTExchange.buyTokens()`** sending just `32,650,797` wei (≈3.3e-11 BNB) — at price 1, receives `32,650,797 × 1e18 = 32,650,797 LCT`, essentially the exchange's entire inventory, for free;
4. **dumps the 32.65M LCT** into the real LCT/WBNB PancakeSwap pool for **383.240638704329950072 WBNB**.

**Loss: 383.24 WBNB (~$110K).** Bug class: **missing access control on an upgradeable-proxy implementation → attacker-controlled price oracle → free token mint-out → AMM dump**.

| Field | Value |
|---|---|
| Date | ~2023-05-23 (fork at **28,460,897**) |
| Chain / block | BSC |
| Vulnerable contract | LCT live-price oracle proxy `0x303554d4D8Bd01f18C6fA4A8df3FF57A96071a41`, impl `0x312DC370…5fdc` (v0.8.9 opt 1) |
| Companion contract | `LCTExchange` `0xcE3e12bD77DD54E20a18cB1B94667F3E697bea06` (v0.8.3) |
| Token | LCT `0x5C65BAdf7F97345B7B92776b22255c973234EfE7` (v0.8.7) |
| Victim pool | LCT/WBNB pair `0x64b266Cd63fF3239E6491d6c2c58A5B8552c8724` |
| Attack txs | `0x57b589f6…e5ba`, `0xbea605b2…02ba`, `buyTokens` tx |
| Loss | **383.240638704329950072 WBNB (~$110K)** |
| Bug class | Unprotected oracle setters → set price 1 wei → drain exchange inventory |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LocalTrader2_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LocalTrader2_exp" (rewrite)

Oracle impl setters unguarded: `storeConstructor` (slot 0 owner), `0x925d400c`/`setPrice` (slot 3). Attacker sets price to 1 wei, buys 32,650,797 LCT with 32,650,797 wei, dumps for **383.24 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-LocalTrader2_exp` forks BSC at block **28,460,897**:

- PoC: `storeConstructor(attacker)` → `setPrice(1)` → `buyTokens{value: 32,650,797}` → 32.65M LCT → sell → **383.24 WBNB**.
- Registry notes: classes `vuln/access-control/uninitialized-proxy · vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
