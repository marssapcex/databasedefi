# 2026-08 — ArrakisFinance: Arrakis Finance G-UNI — Uniswap V3 mint/burn sandwich with no same-tx snapshot

**Incident summary:** 1. Arrakis V1 / G-UNI is a shared Uniswap V3 LP token. mint() and burn() size deposits and redemptions from getUnderlyingBalances(), which reads the pool's live slot0() sqrt price and tick. There is no TWAP, no deviation guard, and no "mint and burn in the same tx" lock on that path. 2. The only TWAP check is on keeper rebalance(). _checkSlippage uses pool.observe(gelatoSlippageInterval) — and it is called only from Gelato's rebalance(), never from user mint/burn. 3. Atomic sandwich. Flash-loan 1,800 WETH from Morpho Blue, dump 145.416963504083295148 WETH into the ENS/WETH 0.3% pool (spot falls to tick -138201, below the vault range 32000–60000), mint 4,486.619135659964587643 shares against that out-of-range mix, swap ~1% of the dumped ENS back through the newly minted liquidity (fees accrue), burn the shares for a richer mix, convert leftover ENS, repay Morpho. 4. Profit is exact. Offline PoC: 2.941350352900037140 WETH. The live attacker unwrapped and tipped 0.05 ETH to the builder; Arrakis confirmed only this deprecated 2021 G-UNI vault was hit, not Arrakis Pro. Share issuance and

**Loss: 2.941350352900037140 WETH (~$7,170) from the legacy G-UNI ENS–WETH vault.** Bug class: **vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / PoC fork block 25,817,965 / 2026-08-23 |
| Chain / block | Ethereum (chainId 1) / PoC fork block 25,817,965 / 2026-08-23 |
| Vulnerable contract | G-UNI ENS–WETH vault proxy 0x7c687f775A3b73BBAb0E15832F24caaB5D53bDDe |
| Attacker | 0xa3B096e4df1247794599a37Af8F5b8CB05D5EB44 |
| Attacker contract | 0x028d9C17B1a097e7e115A6400203df86339BAf4a (unverified) |
| Attack tx | 0x6ae3af4b2f25a56594de99cfb31369150dd9ac059c49efe04b9e3e0163dbc672 — block 25,817,966 |
| Loss | 2.941350352900037140 WETH (~$7,170) from the legacy G-UNI ENS–WETH vault |
| Bug class | vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-ArrakisFinance_exp/ArrakisFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-ArrakisFinance_exp" (rewrite)

1. Arrakis V1 / G-UNI is a shared Uniswap V3 LP token. mint() and burn() size deposits and redemptions from getUnderlyingBalances(), which reads the pool's live slot0() sqrt price and tick. There is no TWAP, no deviation guard, and no "mint and burn in the same tx" lock on that path. 2. The only TWAP check is on keeper rebalance(). _checkSlippage uses pool.observe(gelatoSlippageInterval) — and it is called only from Gelato's rebalance(), never from user mint/burn. 3. Atomic sandwich. Flash-loan 1,800 WETH from Morpho Blue, dump 145.416963504083295148 WETH into the ENS/WETH 0.3% pool (spot falls to tick -138201, below the vault range 32000–60000), mint 4,486.619135659964587643 shares against that out-of-range mix, swap ~1% of the dumped ENS back through the newly minted liquidity (fees accrue), burn the shares for a richer mix, convert leftover ENS, repay Morpho. 4. Profit is exact. Offline PoC: 2.941350352900037140 WETH. The live attacker unwrapped and tipped 0.05 ETH to the builder; Arrakis confirmed only this deprecated 2021 G-UNI vault was hit, not Arrakis Pro. Share issuance and

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-ArrakisFinance_exp`: loss 2.941350352900037140 WETH (~$7,170) from the legacy G-UNI ENS–WETH vault; date Ethereum (chainId 1) / PoC fork block 25,817,965 / 2026-08-23.
- Registry classes: `vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker`.
