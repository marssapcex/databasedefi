# 2026-04 — PerpPair: PerpPair Exploit — Self-Dealt LP/Trader Pair Inflates Curve-Priced PnL out of the Shared Vault

**Incident summary:** PerpPair is a perpetuals AMM. Liquidity providers and traders both post USDC into one shared Vault; profit and loss are settled against that single pool. A position's PnL is computed by valuing its net virtual-asset balance through CurveMath.computeShortReturn over the pool's current liquidity state, and the pool's current liquidity state is freely movable by anyone who opens a trade. 1. The attacker takes a 60,000 USDC Aave V3 flash loan (PerpPair_exp.sol:110, output.txt:1612) and, inside executeOperation, spins up two throwaway helper contracts: a LP helper and a trader helper (PerpPair_exp.sol:130-133). 2. The LP helper deposits 30,000 USDC of collateral and calls PerpPair.addLiquidity(20000e18, 0, …) (PerpPair_exp.sol:191, output.txt:1683) — giving itself a fresh liquidity position whose net asset exposure will be re-priced later. 3. The trader helper deposits 15,000 USDC and opens an oversized 100,000-size long with PerpPair.trade(true, 100000e18, …) (PerpPair_exp.sol:137, output.txt:1792). This trade pushes the curve's globalLiquidityStable/globalLiquidityAsset far from their h

**Loss: 165,617.735181 USDC net profit asserted by the PoC (the real-world incident is quoted at ~165,647.74 USDC). USDC drained out of the shared Vault on Linea.** Bug class: **vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | Linea / fork block 30,067,820 / Apr 2026 |
| Chain / block | Linea / fork block 30,067,820 / Apr 2026 |
| Vulnerable contract | PerpPair — 0xB68396dD4230253d27589e2004Ac37389836AE17; pricing library CurveMath — 0x78197FE93999e34D5A688E1819923c66DCf8F4DB |
| Victim / pool | Vault (shared collateral vault) — 0x61cE9B51010BA52F701444f0F3D1e563F6ae8d91 — the pooled USDC collateral of every PerpPair user |
| Attacker | 0x8D6778d7FAe00aD2e0bc12194cF03B756FED9Db3 |
| Attacker contract | 0xb87275489272ce1c4be358fc5856ea3273093cf8 (coordinator; the PoC re-deploys an equivalent PerpPairAttackCoordinator) |
| Attack tx | 0xcb0744a0d453e5556f162608fae8275dabd14292bffbfcd8394af4610c606447 |
| Loss | 165,617.735181 USDC net profit asserted by the PoC (the real-world incident is quoted at ~165,647.74 USDC). USDC drained out of the shared Vault on Linea |
| Bug class | vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-PerpPair_exp/PerpPair_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-PerpPair_exp" (rewrite)

PerpPair is a perpetuals AMM. Liquidity providers and traders both post USDC into one shared Vault; profit and loss are settled against that single pool. A position's PnL is computed by valuing its net virtual-asset balance through CurveMath.computeShortReturn over the pool's current liquidity state, and the pool's current liquidity state is freely movable by anyone who opens a trade. 1. The attacker takes a 60,000 USDC Aave V3 flash loan (PerpPair_exp.sol:110, output.txt:1612) and, inside executeOperation, spins up two throwaway helper contracts: a LP helper and a trader helper (PerpPair_exp.sol:130-133). 2. The LP helper deposits 30,000 USDC of collateral and calls PerpPair.addLiquidity(20000e18, 0, …) (PerpPair_exp.sol:191, output.txt:1683) — giving itself a fresh liquidity position whose net asset exposure will be re-priced later. 3. The trader helper deposits 15,000 USDC and opens an oversized 100,000-size long with PerpPair.trade(true, 100000e18, …) (PerpPair_exp.sol:137, output.txt:1792). This trade pushes the curve's globalLiquidityStable/globalLiquidityAsset far from their h

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-PerpPair_exp`: loss 165,617.735181 USDC net profit asserted by the PoC (the real-world incident is quoted at ~165,647.74 USDC). USDC drained out of the shared Vault on Linea; date Linea / fork block 30,067,820 / Apr 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
