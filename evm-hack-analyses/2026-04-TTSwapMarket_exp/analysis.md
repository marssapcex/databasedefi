# 2026-04 — TTSwapMarket: TTSwap Market: permissionless initGood + attacker-controlled ERC20 skews AMM accounting via buyGood/payGood

**Incident summary:** 1. Attacker CREATE-deploys a factory (nonce 0) that spawns a child exploit and a fake ERC20 good (spoofed transfer/balanceOf). 2. Child flash-loans 8 WETH from Balancer, then calls permissionless initGood(WETH, packed, fake, goodConfig, …) so the market seeds a new good pair using attacker-chosen quantity and WETH value deposit. 3. Because the fake token fabricates successful transfers of arbitrary quantities, internal currentState / investState (value vs quantity) can be skewed relative to real inventory of existing goods. 4. Repeated buyGood / payGood against market inventory extract USDT, USDC, WBTC, BNB, SOL, and residual WETH at broken rates; tokens are swapped to WETH on Uni v2/v3, the 8 WETH loan is repaid, and 5.098626217469779632 ETH is kept. This is not TesseraSwap. ExVul alert: status/2049788573554229599. initGood is not admin-gated (guardedEntry reentrancy only). Any caller may register a new good by supplying: - _valuegood — an existing value good (WETH) - _erc20address — the new "normal" good (attacker CREATE fake token) - _initial packed uint256 — amount0 = normal qty,

**Loss: 5.098626217469779632 ETH (exact PoC / on-chain profit after 8 WETH Balancer repay).** Bug class: **vuln/logic/incorrect-initialization · vuln/logic/missing-check · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 24991800 (attack in 24991801) / 2026-04-30 |
| Chain / block | Ethereum mainnet / fork 24991800 (attack in 24991801) / 2026-04-30 |
| Vulnerable contract | TTSwap Market proxy — 0x5C70a413fcb7ea8c8D478D06F31f8963cE4EE635 |
| Victim / pool | 0xEefFdB5fCED045EFbaa7293f2D2Eff5EcfBE9A26 |
| Attacker | 0x12494E12A20267c52c445765e9c204CDa7e7A02e |
| Attack tx | 0x43a0161de17f23e8767e736cce39c87bcc4de5e6504a23c98899427f760ee343 |
| Loss | 5.098626217469779632 ETH (exact PoC / on-chain profit after 8 WETH Balancer repay) |
| Bug class | vuln/logic/incorrect-initialization · vuln/logic/missing-check · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-TTSwapMarket_exp/TTSwapMarket_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-TTSwapMarket_exp" (rewrite)

1. Attacker CREATE-deploys a factory (nonce 0) that spawns a child exploit and a fake ERC20 good (spoofed transfer/balanceOf). 2. Child flash-loans 8 WETH from Balancer, then calls permissionless initGood(WETH, packed, fake, goodConfig, …) so the market seeds a new good pair using attacker-chosen quantity and WETH value deposit. 3. Because the fake token fabricates successful transfers of arbitrary quantities, internal currentState / investState (value vs quantity) can be skewed relative to real inventory of existing goods. 4. Repeated buyGood / payGood against market inventory extract USDT, USDC, WBTC, BNB, SOL, and residual WETH at broken rates; tokens are swapped to WETH on Uni v2/v3, the 8 WETH loan is repaid, and 5.098626217469779632 ETH is kept. This is not TesseraSwap. ExVul alert: status/2049788573554229599. initGood is not admin-gated (guardedEntry reentrancy only). Any caller may register a new good by supplying: - _valuegood — an existing value good (WETH) - _erc20address — the new "normal" good (attacker CREATE fake token) - _initial packed uint256 — amount0 = normal qty,

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-TTSwapMarket_exp`: loss 5.098626217469779632 ETH (exact PoC / on-chain profit after 8 WETH Balancer repay); date Ethereum mainnet / fork 24991800 (attack in 24991801) / 2026-04-30.
- Registry classes: `vuln/logic/incorrect-initialization · vuln/logic/missing-check · vuln/oracle/price-manipulation`.
