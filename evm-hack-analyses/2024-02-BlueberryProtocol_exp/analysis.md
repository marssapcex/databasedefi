# 2024-02 — Blueberry Protocol: its Comptroller values debt as `oraclePrice * borrowBalance` with all factors scaled 1e18 — but `borrowBalance` is in the **underlying token's native decimals** (OHM 9, USDC 6, WBTC 8) while the oracle returns 18-decimal USD mantissas: `$1.376M` of real debt is booked as **~$0.000146**; 1 WETH flash collateral borrows out 8,616 OHM + 913,262 USDC + 6.866 WBTC: ~$1.4M (whitehat, returned)

**Incident summary:** Blueberry's money market is a Compound v2 fork: Comptroller (`0xfFadB0bbA4379dFAbFB20CA6823F6EC439429ec2`, Solidity 0.5.16) values debt as `oraclePrice * borrowBalance` and collateral as `collateralFactor * exchangeRate * oraclePrice * bTokenBalance` (Comptroller.sol:928-1030). All three `Exp` factors are scaled by `1e18`, so the product only lands in USD if `borrowBalance` is 18-decimal. It is not: `borrowBalance` comes from `getAccountSnapshot` in the **underlying token's native decimals** (OHM 9, USDC 6, WBTC 8), while the ChainlinkAdapter oracle (`getUnderlyingPrice`) returns a clean **18-decimal USD mantissa** ($12.7748 OHM, $1.0000 USDC, $51,342.24 WBTC). `price(1e18) * nativeBalance(<1e18) / 1e18` collapses by `10^(18 − decimals)`, so **$1.376M of real debt is booked as ~$0.000146**.

Attack (Ethereum mainnet, block **19,287,288**, **Feb 23, 2024**, tx `0xf0464b01d962f714eee9d4392b2494524d0e10ce3eb3723873afd1346b8b06e4`; **whitehat** EOA `0xc0ffeebabe5d496b2dde509f9fa189c25cf29671`, contract `0x3aa228a80f50763045bdfc45012da124bd0a6809`; markets bOHM `0x08830038…`, bUSDC `0x649127D0…`, bWBTC `0xE61ad5B0…`):
1. flash-loans **1 WETH** from Balancer (zero fee), deposits it as collateral (~$2,684);
2. `borrowAllowed` (lines 449-507) reports a comfortable surplus and approves every borrow: **8,616 OHM, 913,262 USDC, 6.866 WBTC (~$1,375,909)**;
3. sells a sliver of OHM (~233 OHM ≈ $2,982) on Uni V3 to recover the 1 WETH and repay the flash loan;
4. gross extraction ~**$1.4M** for ~$0 net capital — whitehat action, later returned.

**Loss: ~$1.38M under-collateralized (recovered by whitehat).** Bug class: **price-oracle decimal mismatch — oracle returns 18-decimal mantissa without normalizing for the underlying token's decimals**.

| Field | Value |
|---|---|
| Date | Feb 23, 2024 (block **19,287,288**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Blueberry `Comptroller` (Unitroller proxy) `0xfFadB0bbA4379dFAbFB20CA6823F6EC439429ec2` (0.5.16) |
| Victim markets | bOHM `0x08830038…`, bUSDC `0x649127D0…`, bWBTC `0xE61ad5B0…` |
| Attacker (whitehat) | EOA `0xc0ffeebabe…9671` / contract `0x3aa228a8…6809` |
| Attack tx | `0xf0464b01d962f714eee9d4392b2494524d0e10ce3eb3723873afd1346b8b06e4` |
| Loss | **~$1,375,909 (8,616 OHM + 913,262 USDC + 6.866 WBTC)** |
| Bug class | Oracle decimal mismatch in liquidity check |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BlueberryProtocol_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BlueberryProtocol_exp" (rewrite)

1 WETH collateral → decimal mismatch → debt booked at 0.01% → borrow 8,616 OHM + 913,262 USDC + 6.866 WBTC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-BlueberryProtocol_exp` forks Ethereum at block **19,287,288**:

- PoC: ~$1,375,909 extraction; debt booked ~$0.000146 vs $1.376M real (tx `0xf0464b01…06e4`).
- Registry notes: classes `vuln/arithmetic/decimal-mismatch · vuln/oracle/missing-validation`.
