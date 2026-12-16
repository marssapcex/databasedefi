# 2025-03 — PTM (Phoenix To Moon) (BSC): the token's `addLiquidity(uint256,uint256)` is **`public` with no access control** while the contract pre-approved PancakeRouter for its own PTM and USDT — pass the amounts and the router pulls straight from the token contract's holdings into the LP: 552.63 USDT

**Incident summary:** **PTM** ("Phoenix To Moon", `0x2E13771622b967e9aFBf0Dc6C7736C6b7544b0b7`, BSC, verified) is a deflationary dividend token built from the common tax-on-transfer template: 3% "distributefee" to a `DividendDistributor` paid in BTCB (PTM.sol:965, 1002-1039), 0.5% `liquidityFee` parked on the token contract itself (966, 1172-1179), 2.4% `burnFee` to `0xdead` (967, 1344-1345). The liquidity-fee PTM sits on `address(this)` until `shouldSwapAndLiquify` trips (1152), when `_transfer` calls internal `swapAndLiquify`. Two constructor lines make the router able to move it: `allowance[address(this)][address(uniswapV2Router)] = type(uint256).max` (994) and `IERC20(USDT).approve(address(uniswapV2Router), max)`. But **`addLiquidity(uint256, uint256)` is `public` with no access control** — the caller passes the amounts and the router pulls those amounts straight out of the token contract's own holdings and locks them into the PTM/USDT pair (missing auth/missing modifier/incorrect state transition).

Attack (BSC, block **47,224,908**, **2025-03-06**, tx `0x1bb9c2a30564ed685580f17890d5fa153edb3e86cc39fe6804cfb6dbfa0cae92`; attacker EOA `0x52e38D496F8D712394D5ED55E4d4Cdd21f1957De`, contract `0x9774d7bBf21f1c50881dF62518c3160ab3a5A989`):
1. flash-borrows **70,000 USDT** from the Pancake V3 USDT/USDC pool, buys PTM (pumping the price and filling the token contract with fee token/USDT);
2. calls the public `addLiquidity(...)` so the router spends the contract's own PTM + USDT into the LP;
3. the attacker then removes the corresponding LP / sells the PTM position;
4. net **+552.63 USDT (≈ $553)**.

**Loss: 552.63 USDT (~$553).** Bug class: **public `addLiquidity()` with no access control spending the contract's own pre-approved token holdings**.

| Field | Value |
|---|---|
| Date | 2025-03-06 (block **47,224,908**) |
| Chain / block | BSC |
| Vulnerable contract | PTM `0x2E13771622b967e9aFBf0Dc6C7736C6b7544b0b7` |
| Attacker | EOA `0x52e38D49…57De` / contract `0x9774d7bB…A989` |
| Attack tx | `0x1bb9c2a30564ed685580f17890d5fa153edb3e86cc39fe6804cfb6dbfa0cae92` |
| Loss | **+552.63 USDT** |
| Bug class | Public `addLiquidity` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-PTM_exp/PTM_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "PTM_exp" (rewrite)

Flash 70K USDT → buy PTM → call public `addLiquidity` spending contract's own PTM/USDT → harvest.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-PTM_exp` forks BSC at block **47,224,908**:

- PoC: **+552.63 USDT** (tx `0x1bb9c2a3…ae92`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/incorrect-state-transition`.
