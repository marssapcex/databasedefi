# 2023-11 — Raft Finance: `ERC20Indexable`'s `storedIndex = backingCollateral ÷ rawSupply` is recomputed on every liquidation — donate 6,001.5 cbETH, liquidate your own dust position (rawSupply → 89 units), and `setIndex` jumps the index 2.25e34 → 6.745e37 (2,994×); `divUp` rounding then mints collateral for 1 wei and borrows **6,638,934 R**: ~$3.2M

**Incident summary:** Raft tracks collateral and debt with rebasing **`ERC20Indexable`** tokens (`rcbETH-c` `0xD0Db31473CaAd65428ba301D2174390d11D0C788`, Solidity 0.8.19); user balance is `rawBalance × storedIndex`, and `storedIndex` is recomputed at every liquidation as **`backingCollateral ÷ rawSupply`** (`ERC20Indexable.f.sol:837-842`). The attacker turned that division into free money: (1) **inflate the index** — open a tiny self-controlled position, **donate 6,001.5 cbETH** straight into the `InterestRatePositionManager` (`0x9AB6b21c…C244`), and **`liquidate()`** their own dust position: liquidation closes the position (raw supply → **89 raw units**) and calls `setIndex(cbETH.balanceOf(PRM))` (`InterestRatePositionManager.f.sol:3886-3896`); with backing **6,003.49 cbETH** over rawSupply 89, the index explodes from `2.25e34` to **`6.745e37`** (2,994×); (2) **mint collateral for 1 wei a pop** — `divUp` collateral-mint rounding (trace-confirmed).

Attack (Ethereum mainnet, fork at **18,543,485**, **10 November 2023**, tx `0xfeedbf51b4e2338e38171f6e19501327294ab1907ab44cfd2d7e7336c975ace7`; attacker EOA `0xc1f2b71a502b551a65eee9c96318afdd5fd439fa`, contract `0x0A3340129816a86b62b7eafD61427f743c315ef8`): with 150 wei of real collateral inflated by the index and rounding-up mint, the attacker borrowed **6,638,934.34 R** (protocol stablecoin), ending with **6,552,367.82 R + 36.24 ETH** — ~**$3.2M**.

**Loss: ~$3.2M (6,638,934 R minted against dust).** Bug class: **share-inflation (donation) attack on an index/share accounting token + `divUp` rounding-up mint**.

| Field | Value |
|---|---|
| Date | Nov 10, 2023 (fork at **18,543,485**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ERC20Indexable` (rcbETH-c) `0xD0Db31473CaAd65428ba301D2174390d11D0C788` |
| Vulnerable manager | `InterestRatePositionManager` `0x9AB6b21c…C244` |
| Attacker | EOA `0xc1f2b71a…39fa` / contract `0x0A334012…5ef8` |
| Attack tx | `0xfeedbf51b4e2338e38171f6e19501327294ab1907ab44cfd2d7e7336c975ace7` |
| Loss | **~$3.2M (6,638,934.34 R borrowed)** |
| Bug class | Liquidation `setIndex` donation + divUp mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Raft_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Raft_exp" (rewrite)

6,001.5 cbETH donation + self-liquidation → index 2.25e34 → 6.745e37 → 1-wei collateral mints → borrow 6,638,934 R → **~$3.2M**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-Raft_exp` forks Ethereum at block **18,543,485**:

- PoC: index ×2,994; borrowed **6,638,934.34 R**; final 6,552,367.82 R + 36.24 ETH (tx `0xfeedbf51…ace7`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
