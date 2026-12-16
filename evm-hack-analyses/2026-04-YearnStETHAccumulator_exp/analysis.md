# 2026-04 — YearnStETHAccumulator: Victim automation execute() missing auth drains yvWETH via Yearn withdrawal path

**Incident summary:** 1. Victim EOA holds ~384.667 yvWETH and grants max allowance to a personal automation at 0x143A…181A. 2. Automation exposes execute((uint8,bytes)[]) (selector 0x49650044) without msg.sender == owner checks. rescueERC20 / rescueETH correctly gate on the hardcoded victim owner. 3. Attacker CREATE-deploys a factory+child that calls execute with three ops: transferFrom yvWETH from victim → automation, withdraw shares to WETH (vault → strategies → WETH), then transfer WETH out. 4. Child unwraps WETH → ETH and forwards 429.210570004163139903 ETH to the attacker EOA. This is not an official Yearn core or strategy vulnerability. - ExVul labeled the incident around StrategystETHAccumulatorV3 / StrategyRouterV3 because those Yearn-style strategy contracts appear on the withdrawal fund path when yvWETH shares are redeemed (vault pulls liquidity from strategies, including stETH accumulator → Curve). - banteg (Yearn) clarified on X: the root cause is the victim's personal automation contract (meant to convert yvWETH on another platform). Its execute() lacked an owner check, so anyone could spend

**Loss: 429.210570004163139903 ETH (exact internal transfer / PoC profit).** Bug class: **vuln/access-control/missing-modifier · vuln/logic/missing-check · vuln/dependency/approval**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 24981716 (attack in 24981717) / 2026-04-29 |
| Chain / block | Ethereum mainnet / fork 24981716 (attack in 24981717) / 2026-04-29 |
| Vulnerable contract | Victim personal automation — 0x143A737bfFC6414b61134F513CEED1a64390181A (unverified) |
| Victim / pool | 0x98289E90d6fC92a8769bC892D006A2Baa7705aFE |
| Attacker | 0x6A818c673B098621e9BfB2AdC80060906cf7B327 |
| Attack tx | 0xebaaab69baa3cd2543eb80ecfb8e3ed226b9e5a6f5694891a8adf4edbcbd8107 |
| Loss | 429.210570004163139903 ETH (exact internal transfer / PoC profit) |
| Bug class | vuln/access-control/missing-modifier · vuln/logic/missing-check · vuln/dependency/approval |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-YearnStETHAccumulator_exp/YearnStETHAccumulator_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-YearnStETHAccumulator_exp" (rewrite)

1. Victim EOA holds ~384.667 yvWETH and grants max allowance to a personal automation at 0x143A…181A. 2. Automation exposes execute((uint8,bytes)[]) (selector 0x49650044) without msg.sender == owner checks. rescueERC20 / rescueETH correctly gate on the hardcoded victim owner. 3. Attacker CREATE-deploys a factory+child that calls execute with three ops: transferFrom yvWETH from victim → automation, withdraw shares to WETH (vault → strategies → WETH), then transfer WETH out. 4. Child unwraps WETH → ETH and forwards 429.210570004163139903 ETH to the attacker EOA. This is not an official Yearn core or strategy vulnerability. - ExVul labeled the incident around StrategystETHAccumulatorV3 / StrategyRouterV3 because those Yearn-style strategy contracts appear on the withdrawal fund path when yvWETH shares are redeemed (vault pulls liquidity from strategies, including stETH accumulator → Curve). - banteg (Yearn) clarified on X: the root cause is the victim's personal automation contract (meant to convert yvWETH on another platform). Its execute() lacked an owner check, so anyone could spend

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-YearnStETHAccumulator_exp`: loss 429.210570004163139903 ETH (exact internal transfer / PoC profit); date Ethereum mainnet / fork 24981716 (attack in 24981717) / 2026-04-29.
- Registry classes: `vuln/access-control/missing-modifier · vuln/logic/missing-check · vuln/dependency/approval`.
