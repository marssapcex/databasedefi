# 2026-11 — Premia: underwriter vaults write collateral into any factory-deployed pool

**Incident summary:** A Premia underwriter vault sells options and posts the collateral with IPool.writeFrom. The only check on the pool is that Premia's factory has deployed a contract for that strike and maturity. The factory will deploy a pool for any key. The pool does not need open interest, liquidity, or a previous trade. The setup transaction sends 0.01 ETH and creates six empty pools through that factory. The next two transactions flash-borrow from Balancer and buy options from the WBTC, WETH, and ARB call and put vaults. Each vault writes its collateral into the attacker's pool. The pool's fee accounting then pays that collateral back to the attacker. The attacker finishes with 191.765701446000165594 ETH. _getPoolAddress returns the factory address whenever isDeployed is true. _getQuoteInternal reverts only when the address is zero. The trade then calls writeFrom on that pool. 1. Do not treat "the factory deployed this address" as proof the pool is a market the vault should underwrite. 2. Require a vault-controlled allowlist of pool addresses, or require the pool to have been listed by the vault

**Loss: WBTC call vault 3.64410382 WBTC, WETH call vault 43.472545677315167985 WETH, ARB call vault 46,215.428616328829808000 ARB, WBTC put vault 20,215.067131 USDC.e, WETH put vault 21,333.613826 USDC.e, ARB put vault 6,930.677.** Bug class: **vuln/logic/missing-validation · vuln/defi/option-settlement**.

| Field | Value |
|---|---|
| Date | Arbitrum / fork block 520,166,284 / 2026-11-01 |
| Chain / block | Arbitrum / fork block 520,166,284 / 2026-11-01 |
| Vulnerable contract | UnderwriterVault 0xb539ff8563974d407fd6d717ff2f930e99093d21 |
| Attacker | 0xbeba8cefd0d75d747c5ad966dc17c0bb60d84dbd |
| Attacker contract | 0x577168c8c6fa937495c3d6961f1d7d734b2d785f |
| Attack tx | setup 0xe3c263fcae544954367998e48e13112875cfd38a3b9a240e7818bb96313831f5, drain 0x64602cbbeba5d3c7a5e2cff4f98cc118886fc6051c56fa50458abec2c90441ac, drain 0xd7e8086df0570c5389ca27eb9bcdff290e810c094155b410a42e5bad2b3244ff |
| Loss | WBTC call vault 3.64410382 WBTC, WETH call vault 43.472545677315167985 WETH, ARB call vault 46,215.428616328829808000 ARB, WBTC put vault 20,215.067131 USDC.e, WETH put vault 21,333.613826 USDC.e, ARB put vault 6,930.677768 USDC.e |
| Bug class | vuln/logic/missing-validation · vuln/defi/option-settlement |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-Premia_exp/Premia_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-Premia_exp" (rewrite)

A Premia underwriter vault sells options and posts the collateral with IPool.writeFrom. The only check on the pool is that Premia's factory has deployed a contract for that strike and maturity. The factory will deploy a pool for any key. The pool does not need open interest, liquidity, or a previous trade. The setup transaction sends 0.01 ETH and creates six empty pools through that factory. The next two transactions flash-borrow from Balancer and buy options from the WBTC, WETH, and ARB call and put vaults. Each vault writes its collateral into the attacker's pool. The pool's fee accounting then pays that collateral back to the attacker. The attacker finishes with 191.765701446000165594 ETH. _getPoolAddress returns the factory address whenever isDeployed is true. _getQuoteInternal reverts only when the address is zero. The trade then calls writeFrom on that pool. 1. Do not treat "the factory deployed this address" as proof the pool is a market the vault should underwrite. 2. Require a vault-controlled allowlist of pool addresses, or require the pool to have been listed by the vault

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-Premia_exp`: loss WBTC call vault 3.64410382 WBTC, WETH call vault 43.472545677315167985 WETH, ARB call vault 46,215.428616328829808000 ARB, WBTC put vault 20,215.067131 USDC.e, WETH put vault 21,333.613826 USDC.e, ARB put vault 6,930.677768 USDC.e; date Arbitrum / fork block 520,166,284 / 2026-11-01.
- Registry classes: `vuln/logic/missing-validation · vuln/defi/option-settlement`.
