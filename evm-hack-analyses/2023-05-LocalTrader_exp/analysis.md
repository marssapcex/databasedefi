# 2023-05 — LocalTraders (LCT, variant 1): the same oracle is an upgradeable proxy whose **initializer** `storeConstructor` and `setPrice` are re-runnable by anyone — re-init to seize the owner slot, `setPrice(1)`, buy the exchange's entire 32,650,798 LCT for 32,650,798 wei and swap for 383.24 WBNB

**Incident summary:** **`LocalTraders` (LCT)** (`0x5C65BAdf7F97345B7B92776b22255c973234EfE7`, vanilla OZ ERC20, 300M supply) is sold by **`LCTExchange`** (`0xcE3e12bD77DD54E20a18cB1B94667F3E697bea06`, v0.8.3): users send BNB to `buyTokens()` and receive LCT from the exchange's own inventory (32,650,798.7462 LCT at the fork block) at a "live price" read from an oracle (`getTokenPrice()` via `getLivePriceFromInheritance()`, `tokenAmount = (msg.value / price) * 1e18`). That oracle, behind `0x303554d4D8Bd01f18C6fA4A8df3FF57A96071a41` (impl `0x312DC37075646c7e0DBA21DF5BdFe69E76475fdc`), is an **upgradeable proxy whose implementation exposes two unprotected functions**: a re-runnable **initializer** (`storeConstructor(address)`, selector `0xb5863c10`) that rewrites the owner slot, and a `setPrice(uint256)` (selector `0x925d400c`) that overwrites the stored price. Neither is access-controlled.

Attack (BSC, block **28,460,897**, ~23 May 2023, tx `0x57b589f631f8ff20e2a89a649c4ec2e35be72eaecf155fdfde981c0fec2be5ba`, followed by the `setPrice` and `buyTokens` txs):
1. **calls `storeConstructor(temp)`** to (re)initialize the oracle and seize owner-equivalent rights;
2. **calls `setPrice(1)`** to set the price divisor to **1 wei**;
3. **calls `LCTExchange.buyTokens{value: 32,650,798 wei}()`** — with `price == 1` the exchange hands over its *entire* **32,650,798 LCT** inventory for ~0.0000000327 BNB;
4. **dumps the 32.65M LCT** into the PancakeSwap LCT/WBNB pair `0x64b266Cd63fF3239E6491d6c2c58A5B8552c8724` for **383.24 WBNB** — the pool's real liquidity.

**Loss: ~383.24 WBNB (≈$120K).** Bug class: **missing access control on an upgradeable contract's (re-)initializer + a price-divisor oracle the exchange trusts blindly**.

| Field | Value |
|---|---|
| Date | ~2023-05-23 (block **28,460,897**) |
| Chain / block | BSC |
| Vulnerable contract | Oracle proxy `0x303554d4D8Bd01f18C6fA4A8df3FF57A96071a41` (impl `0x312DC370…5fdc`) |
| Drained contracts | `LCTExchange` `0xcE3e12bD…ea06` + LCT/WBNB pair `0x64b266Cd63fF3239E6491d6c2c58A5B8552c8724` |
| Token | `LocalTraders` `0x5C65BAdf7F97345B7B92776b22255c973234EfE7` |
| Attack tx | `0x57b589f631f8ff20e2a89a649c4ec2e35be72eaecf155fdfde981c0fec2be5ba` |
| Loss | **~383.24 WBNB (≈$120K)** |
| Bug class | Unprotected initializer + `setPrice` oracle |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LocalTrader_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LocalTrader_exp" (rewrite)

Re-init oracle via `storeConstructor`, `setPrice(1)`, `buyTokens` with 32,650,798 wei gets 32,650,798 LCT, sells for **383.24 WBNB**. Same incident as `LocalTrader2_exp`, described from the initializer angle.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-LocalTrader_exp` forks BSC at block **28,460,897**:

- PoC: re-init + `setPrice(1)` + `buyTokens` + dump → **≈383.24 BNB**.
- Registry notes: classes `vuln/access-control/uninitialized-proxy · vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
