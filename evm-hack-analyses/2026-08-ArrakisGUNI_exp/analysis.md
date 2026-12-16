# 2026-08 — ArrakisGUNI: Arrakis V1 G-UNI — Uniswap V3 spot-priced mint/burn sandwich (typed reconstruction)

**Incident summary:** Arrakis V1 (G-UNI) is a shared Uniswap V3 LP token. mint() and burn() size deposits and redemptions from getUnderlyingBalances(), which reads the pool's instantaneous slot0() sqrt price. The contract's TWAP / slippage guard wraps only the manager rebalance() path. The attacker, in one Morpho flash loan of 1,800 WETH: 1. Swaps 150 WETH into the ENS/WETH 0.3% pool down to the min-price bound (~145.42 WETH in, ~13,292.5 ENS out) — tick walks below the vault range. 2. vault.mint(4_486.619135659964587643, this) — deposits ~1,253.39 WETH + ~13,159.59 ENS priced at the skewed spot. 3. Swaps ~132.93 ENS back (partial tick restore; fees accrue on the now-larger position). 4. vault.burn the same shares — redeems ~1,248.41 WETH + ~13,283.30 ENS (WETH-poorer, ENS-richer). 5. Sells all ENS back to WETH, repays Morpho. Surplus 2.9414 WETH. Verified ArrakisVaultV1 (quoted from the sibling registry sources; same bytecode): _checkSlippage / pool.observe(gelatoSlippageInterval) is only called from Gelato rebalance(). User mint/burn have no TWAP, no deviation band, no "same-tx mint+burn" lock. mint and

**Loss: 2.941350352900037140 WETH (~$7,170) from the legacy G-UNI ENS/WETH vault output.txt.** Bug class: **vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,817,965 / 2026-08-23 |
| Chain / block | Ethereum / fork 25,817,965 / 2026-08-23 |
| Vulnerable contract | G-UNI ENS/WETH vault proxy 0x7c687f775A3b73BBAb0E15832F24caaB5D53bDDe |
| Attacker | 0xa3B096e4df1247794599a37Af8F5b8CB05D5EB44 |
| Attacker contract | 0x028d9C17B1a097e7e115A6400203df86339BAf4a (unverified; not replayed here) |
| Attack tx | 0x6ae3af4b2f25a56594de99cfb31369150dd9ac059c49efe04b9e3e0163dbc672 — block 25,817,966 |
| Loss | 2.941350352900037140 WETH (~$7,170) from the legacy G-UNI ENS/WETH vault output.txt |
| Bug class | vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-ArrakisGUNI_exp/ArrakisGUNI_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-ArrakisGUNI_exp" (rewrite)

Arrakis V1 (G-UNI) is a shared Uniswap V3 LP token. mint() and burn() size deposits and redemptions from getUnderlyingBalances(), which reads the pool's instantaneous slot0() sqrt price. The contract's TWAP / slippage guard wraps only the manager rebalance() path. The attacker, in one Morpho flash loan of 1,800 WETH: 1. Swaps 150 WETH into the ENS/WETH 0.3% pool down to the min-price bound (~145.42 WETH in, ~13,292.5 ENS out) — tick walks below the vault range. 2. vault.mint(4_486.619135659964587643, this) — deposits ~1,253.39 WETH + ~13,159.59 ENS priced at the skewed spot. 3. Swaps ~132.93 ENS back (partial tick restore; fees accrue on the now-larger position). 4. vault.burn the same shares — redeems ~1,248.41 WETH + ~13,283.30 ENS (WETH-poorer, ENS-richer). 5. Sells all ENS back to WETH, repays Morpho. Surplus 2.9414 WETH. Verified ArrakisVaultV1 (quoted from the sibling registry sources; same bytecode): _checkSlippage / pool.observe(gelatoSlippageInterval) is only called from Gelato rebalance(). User mint/burn have no TWAP, no deviation band, no "same-tx mint+burn" lock. mint and

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-ArrakisGUNI_exp`: loss 2.941350352900037140 WETH (~$7,170) from the legacy G-UNI ENS/WETH vault output.txt; date Ethereum / fork 25,817,965 / 2026-08-23.
- Registry classes: `vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker`.
