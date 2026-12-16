# 2025-01 — Paribus (Arbitrum): `AlgebraV1PriceOracle.getPositionPrice(tokenId)` values a Camelot/Algebra LP NFT from the pool's **current spot `sqrtRatioX96` in `globalState()`** — dump 1,000,000 USDT into the thin PBX/USDT pool to move the tick, mint a wide-range LP NFT, deposit it as collateral, borrow four markets: ~$86K

**Incident summary:** Paribus is a Compound-V2-style money market on Arbitrum that accepts **concentrated-liquidity LP NFTs (Camelot/Algebra V1, Uniswap V3 positions) as collateral** (`PNFTToken`, `ComptrollerNFTPart2.sol:133-166`). To value such an NFT, the oracle `ArbitrumPriceOracle` `0xa185a8c0929D473f2d0d2A132c4464fc01380bCe` (`AlgebraV1PriceOracle`) reads the pool's **current spot price `sqrtRatioX96` directly from `globalState()`** (AlgebraV1PriceOracle.sol:38), then splits the position's liquidity into token0/token1 via `LiquidityAmounts.getAmountsForLiquidity` (UniV3PriceOracle.sol:46-60). On-chain AMM spot price is trivially manipulable inside one transaction. The attacker dumped 1,000,000 USDT into the thin **PBX/USDT Camelot pool** `0x25874cC60cBF7495b7Cd1FA724178d251CfAD5a8` to push the tick to an extreme, minted a wide-range LP NFT, deposited it as collateral; the oracle valued it far above the ≈$500K actually inside, granting borrowing power to drain four Paribus markets (pETH `0xAffd437801434643B734D0B2853654876F66f7D7` first, ARB, WBTC, USDT; comptroller `0x712E2B12D75fe092838A3D2ad14B6fF73d3fdbc9` → `0x1983e765…`).

Attack (Arbitrum One, block **296,699,666**, **Jan 18, 2025**, tx `0xf5e753d3da60db214f2261343c1e1bc46e674d2fa4b7a953eaf3c52123aeebd2`; attacker EOA `0x56190CAC88b8D4b5D5Ed668ef81828913932e7Ed`):
1. flash-borrows **3,093,209.81 USDT** from Aave V3;
2. pumps the Camelot PBX/USDT pool: swaps 1,000,000 USDT → **31,170,612.93 PBX**, moving the spot price;
3. mints a wide-range Camelot LP position (**NFT #224023**) holding ≈136,766 PBX + 500,000 USDT;
4. deposits that NFT as collateral (`enterNFTMarkets` + `PNFTToken.mint`);
5. borrows: **12.59996 ETH**, **6,510.27 ARB**, **0.36729789 WBTC**, **3,924.21 USDT**;
6. unwinds PBX→USDT and WBTC→USDT, repays the flash loan (3,094,756.41 USDT incl. premium), keeps **+10,283.19 USDT** realized plus the ETH/ARB — total **~$86K**; the LP-NFT and bad debt are abandoned.

**Loss: ~$86K.** Bug class: **spot-price oracle manipulation of LP-NFT collateral (Algebra/UniV3 position valuation from instantaneous `globalState()`/`slot0`)**.

| Field | Value |
|---|---|
| Date | Jan 18, 2025 (block **296,699,666**) |
| Chain / block | Arbitrum One |
| Vulnerable contract | `ArbitrumPriceOracle`/`AlgebraV1PriceOracle` `0xa185a8c0929D473f2d0d2A132c4464fc01380bCe` (0.5.17) |
| Borrow market hit first | pETH `0xAffd437801434643B734D0B2853654876F66f7D7` |
| Manipulated pool | Camelot PBX/USDT `0x25874cC60cBF7495b7Cd1FA724178d251CfAD5a8` |
| Attacker | EOA `0x56190CAC…e7Ed` |
| Attack tx | `0xf5e753d3da60db214f2261343c1e1bc46e674d2fa4b7a953eaf3c52123aeebd2` |
| Loss | **~$86K (+10,283.19 USDT realized)** |
| Bug class | LP-NFT spot price oracle manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Paribus_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Paribus_exp" (rewrite)

Flash 3.09M USDT → pump PBX/USDT pool → mint LP NFT #224023 → deposit → borrow ETH/ARB/WBTC/USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-Paribus_exp` forks Arbitrum at block **296,699,666**:

- PoC: 3,093,209.81 USDT flash; 12.59996 ETH + 6,510.27 ARB + 0.36729789 WBTC + 3,924.21 USDT borrowed; net realized **+10,283.193627 USDT** (tx `0xf5e753d3…ebd2`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
