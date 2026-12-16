# 2024-09 — Onyx Protocol (ETH): a near-empty `oETH` market makes `exchangeRate = (cash + borrows − reserves) / totalSupply` inflate to **≈2.152e26** (Compound-fork donation + rounding), **composed with** `NFTLiquidation.liquidateWithSingleRepay()` accepting an **attacker-supplied `oTokenRepay`** and calling `transfer()`/`borrowBalanceCurrent()` on it — a fake token = arbitrary reentrant hook inside the trust boundary: borrow 100% of every market: ~$3.8M

**Incident summary:** Onyx Protocol is a Compound v2 fork (contracts Solidity v0.5.17; oTokens are `OEther`/`OErc20Delegator` proxies over `Comptroller`/`Unitroller`). Two facts make it exploitable: (1) **the `oETH` (OEther) market's token supply was near-empty**, so its exchange rate `exchangeRate = (cash + borrows − reserves) / totalSupply` (contracts_OToken.sol:340-370) was inflatable to **≈2.152 × 10²⁶** — a tiny `oETH` balance represents enormous collateral — with Compound's integer rounding in `mint`/`redeemUnderlying` letting the attacker round the rate up further for free; (2) **`NFTLiquidation.liquidateWithSingleRepay()`** (impl `0xf10bc5be84640236c71173d1809038af4ee19002`, proxied) lets the caller pass an **arbitrary `oTokenRepay` and `oTokenCollateral` address**: it calls `IOErc20(oTokenRepay).borrowBalanceCurrent(borrower)`, `.underlying()`, and `IERC20(oTokenRepay).transfer(...)` on those **attacker-controlled contracts** (NFTLiquidation.sol:696-738). Supplying a fake `oTokenRepay` (`0x4f8b8c1b828147c1d6efc37c0326f4ac3e47d068`) turns the liquidation into a reentrant hook running arbitrary code inside the protocol's trust boundary.

Attack (Ethereum mainnet, block **20,834,658**, **Sep 26, 2024**, tx `0x46567c731c4f4f7e27c4ce591f0aebdeb2d9ae1038237a0134de7b13e63d8729`, PoC: `AttackerC` @ `0x9599…1d6a`):
1. flash-borrows **2,000 WETH** from Balancer;
2. **mints `oETH`** by depositing 1,999.5 ETH, becoming the dominant supplier of the empty `oETH` market → collateral worth ≈2,000 ETH at the inflated rate;
3. **enters all markets** and **borrows 100% of the cash** of every juicy market — `oXCN` 7,350,326 XCN, `oDAI` 5,148 DAI, `oBTC` 0.2299 WBTC, `oUSDT` 50,780 USDT — forwarding each to the attacker EOA;
4. borrows **4,107,530 VUSD** (`oVUSD`) and a tiny extra slice to push its account into **shortfall** so it qualifies as a liquidatable "borrower";
5. the fake `oTokenRepay` in `liquidateWithSingleRepay()` re-enters and lets it seize the remaining collateral; total **~$3.8M** (3.81M VUSD net + the rest).

**Loss: ~$3.8M.** Bug class: **empty-market exchange-rate inflation (Compound-fork "donation" attack) composed with a liquidation entry point that trusts an attacker-supplied `oTokenRepay`**.

| Field | Value |
|---|---|
| Date | Sep 26, 2024 (block **20,834,658**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `NFTLiquidation` impl `0xf10bc5be84640236c71173d1809038af4ee19002` |
| Victim | Onyx markets: oVUSD, oXCN, oDAI, oBTC, oUSDT, oETH |
| Fake `oTokenRepay` | `0x4f8b8c1b828147c1d6efc37c0326f4ac3e47d068` |
| Attacker | EOA `0x680910cf…f36b` / contract `0xa57eda20…8956`, `0xae7d68b1…a223` |
| Attack tx | `0x46567c731c4f4f7e27c4ce591f0aebdeb2d9ae1038237a0134de7b13e63d8729` |
| Loss | **~$3.8M (4.11M VUSD, 7.35M XCN, 5,148 DAI, 0.2299 WBTC, 50,780 USDT)** |
| Bug class | Empty-market rate inflation + fake oToken |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OnyxDAO_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OnyxDAO_exp" (rewrite)

Inflate empty `oETH` exchange rate → borrow all markets → fake `oTokenRepay` reentrancy in liquidation.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-OnyxDAO_exp` forks Ethereum at block **20,834,658**:

- PoC: 2,000 WETH flash; oETH rate ≈2.152e26; **~$3.8M** drained (tx `0x46567c73…8729`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/oracle/price-manipulation`.
