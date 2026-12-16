# 2024-07 — Minterest (Mantle): `lendRUSDY()` snapshots the exchange rate **before** the deposit is pulled in, `redeemUnderlying()` recomputes it **after** the deposit's cash is already in the market — flash 4.27M USDY per loop, get mUSDY minted at the low rate and burn at the high rate: 24 loops → 87.44e18 phantom mUSDY → borrow 223 WETH + 204 mETH (~427 ETH, ~$1.36M)

**Incident summary:** Minterest is a Compound-v2-style money market on Mantle; **`mUSDY`** (proxy `0x5edBD8808F48Ffc9e6D4c0D6845e0A0B4711FD5c`) lets users supply Ondo's rebasing **rUSDY** while accounting internally in **USDY** (v0.8.17 Minterest / v0.8.16 rUSDYW). In Compound forks `exchangeRate = (cash + totalBorrows − protocolInterest) / totalTokenSupply` (MToken.sol:252-266), `cash = underlying.balanceOf(this)` (278-280). The supply entry **`lendRUSDY()` snapshots the market exchange rate *before* it pulls the deposit in**, while the matching exit **`redeemUnderlying()` recomputes it *after* the deposit's cash is already sitting in the market**. Because the deposit (~4.27M USDY per loop, from a flash loan) is huge relative to existing cash, it materially moves the exchange rate within one `lend → redeem` round-trip: `lendRUSDY` mints mUSDY at the **lower pre-deposit** rate (⇒ **more** collateral tokens), while `redeemUnderlying` burns mUSDY at the **higher post-deposit** rate (⇒ **fewer** burned to pull the same USDY back out). Each loop the attacker gets ~all their USDY back **and keeps a sliver of mUSDY for free**.

Attack (Mantle, block **66,416,576**, **July 2024**, tx `0xb3c4c313a8d3e2843c9e6e313b199d7339211cdc70c2eca9f4d88b1e155fd6bd`; attacker EOA `0x618f768af6291705eb13e0b2e96600b3851911d1`, contract `0x5fdac50aa48e3e86299a04ad18a68750b2074d2d`; flash source USDY pool `0xe38E3a804eF845e36F277D86Fb2b24b8C32B3340`, ERC-3156-style `flash()`):
1. flashes ~4.27M USDY, wraps USDY → rUSDY, calls `lendRUSDY`, unwraps on redemption;
2. repeats the `lend → redeemUnderlying` round-trip **24 times**, ending with **87.4405e18** mUSDY of phantom collateral;
3. the `Supervisor` values that as enormous collateral; the attacker **borrows 223 WETH from mWETH (`0xfa1444aC7917d6B96Cac8307E97ED9c862E387Be`) and 204 mETH from mMETH (`0x5aA322875a7c089c1dB8aE67b6fC5AbD11cf6…`) and never repays**;
4. total **≈427 ETH (~$1.36M @ $3,193/WETH)**. The rUSDY `wrap`/`unwrap` detour is just the wrapper; the exploitable defect is the stale-rate asymmetry inside the Minterest market.

**Loss: ~427 ETH (~$1.36M).** Bug class: **stale/asymmetric exchange-rate accounting in a Compound-fork lend/redeem pair; self-deposit moves the rate within the same call**.

| Field | Value |
|---|---|
| Date | July 2024 (block **66,416,576**) |
| Chain / block | Mantle |
| Vulnerable contract | Minterest `mUSDY` market `0x5edBD8808F48Ffc9e6D4c0D6845e0A0B4711FD5c` |
| Victim markets | mWETH `0xfa1444aC…87Be`, mMETH `0x5aA32287…` |
| Flash source | USDY pool `0xe38E3a804eF845e36F277D86Fb2b24b8C32B3340` |
| Attacker | EOA `0x618f768a…11d1` / contract `0x5fdac50a…4d2d` |
| Attack tx | `0xb3c4c313a8d3e2843c9e6e313b199d7339211cdc70c2eca9f4d88b1e155fd6bd` |
| Loss | **223 WETH + 204 mETH (~427 ETH, ~$1.36M)** |
| Bug class | Stale exchange-rate in `lendRUSDY` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Minterest_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Minterest_exp" (rewrite)

`lendRUSDY` uses pre-deposit rate, `redeemUnderlying` uses post-deposit rate → 24 loops mint 87.44e18 mUSDY free → borrow WETH + mETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-Minterest_exp` forks Mantle at block **66,416,576**:

- PoC: 87.4405e18 mUSDY accumulated; borrow **223 WETH + 204 mETH ≈ 427 ETH** (tx `0xb3c4c313…d6bd`).
- Registry notes: classes `vuln/oracle/stale-price · vuln/logic/incorrect-order-of-operations`.
