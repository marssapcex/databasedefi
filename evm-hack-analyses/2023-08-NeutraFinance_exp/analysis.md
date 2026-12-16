# 2023-08 — Neutra Finance: `Convert.getAmountOut()` values old `WETH/NEU` LP from the pair's **live `getReserves()`** — flash 1000 WETH, swap 849 WETH into the old pool (reserve 9.68 → 858.68 WETH, 88.7×), convert 7.39 old-LP for 951.74 of the 951.99 new-LP treasury, swap back and burn: +23.57 WETH (~$48K)

**Incident summary:** Neutra Finance's LP-migration teller **`Convert`** (`0xdbd3d6040f87A9F822839Cb31195Ad25C2D0D54d`, Solidity v0.8.11, opt 1) pays **new** `NEU1/WETH` Camelot LP (`0x2ea3CA79413C2EC4C1893D5f8C34C16acB2288A4`) from a pre-held treasury for **old** `WETH/NEU` LP (`0x65eBC8Cfd2aF1D659ef2405a47172830180Ba440`). `getAmountOut()` (lines 36-55) values the incoming LP by reading the input pair's live `getReserves()` at call time: `pairTokenAmount = reserves0 * _amount / inputTotalSupply`, `return outputTotalSupply * pairTokenAmount / reserves3` — **spot state of a constant-product AMM**, movable in one swap.

Attack (Arbitrum, fork block **117,189,138**, **2 August 2023**, reference tx `0x6301d4c9f7ac1c96a65e83be6ea2fff5000f0b1939ad24955e40890bd9fe6122`; attacker contract proxied by test address `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; Balancer Vault flash loan 1000 WETH, 0 fee):
1. buys tiny NEU, adds liquidity → **7.39 old-LP** tokens (worth 0.15 WETH honestly);
2. **swaps 849 WETH into the old pool** → WETH reserve **9.68 → 858.68 (~88.7×)**;
3. `convert(7.39 LP)` → valued at 13.31 WETH → pays out **951.74** of 951.99 new-LP treasury;
4. **swaps the 849 WETH back out** (849.3 in, 848.94 out);
5. **burns the 951.74 new-LP** → **68,157 NEU1 + 13.31 WETH**, dumps NEU1, repays 1000 WETH → **+23.573 WETH** (~$48K).

**Loss: ~$48K (+23.57 WETH).** Bug class: **spot-price (reserve) manipulation feeding a token-migration valuation oracle**.

| Field | Value |
|---|---|
| Date | August 2, 2023 (fork block **117,189,138**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `Convert` `0xdbd3d6040f87A9F822839Cb31195Ad25C2D0D54d` (v0.8.11, opt 1) |
| Victim pools | old LP `0x65eBC8Cf…a440` (manipulated), new LP `0x2ea3CA79…88A4` (drained via burn) |
| Flash-loan source | Balancer Vault `0xBA122222…F2C8` (1000 WETH) |
| Reference tx | `0x6301d4c9f7ac1c96a65e83be6ea2fff5000f0b1939ad24955e40890bd9fe6122` |
| Loss | **+23.57 WETH (~$48K)** |
| Bug class | Spot reserve in `getAmountOut()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NeutraFinance_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NeutraFinance_exp" (rewrite)

849 WETH skews old pool 88.7× → convert 7.39 old-LP → 951.74 new-LP → burn 68,157 NEU1 + 13.31 WETH → **+23.573 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-NeutraFinance_exp` forks Arbitrum at block **117,189,138**:

- PoC: after repaying 1000 WETH: **23.573** (tx `0x6301d4c9…6122`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
