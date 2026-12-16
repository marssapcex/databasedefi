# 2026-09 — InternetToken: Internet Token swapV3 mints arbitrary INT to a fake pool — validateSupply is burned around

**Incident summary:** Internet Token (INT, RewardToken 0x968D6A…eC19) on Base mints only from addresses that hold TOKEN_MINTER. LiquidityUnifier holds that role. Its swapV3(address token, address pool) is public. It checks that pool has code, is not on an exclusion list, and that pool.token0() / pool.token1() are {rewardToken, token} in either order. It does not check the Uniswap V3 factory. It sets currentPoolV3 = pool and calls pool.swap(...). A contract the attacker deploys passes those three checks. Its swap ignores the arguments and reenters uniswapV3SwapCallback(mintAmount, mintAmount, ""). The callback's only guard is msg.sender == currentPoolV3. That is the fake pool, so the unifier mints mintAmount INT to it output.txt:74. The one economic guard, validateSupply, snapshots totalSupply() and reverts if supply is higher after swapV3. Still inside the fake swap, before that check, the attacker calls Convertor.convert(INT, mintAmount), which burns the INT and sends the bridged token (OptimismMintableERC20 0x1D34…ff4C) the other way. Supply returns to the snapshot: 808,409,913.595513467171581989 before

**Loss: Mint 925,411,678.379023085745037207 INT, dump 161,265,976.195260022578593802 INT for 5.846988019325688317 WETH, keep 764,145,702.183763063166443405 INT output.txt:9, output.txt:10. Public figure ~$265K including the reta.** Bug class: **vuln/reentrancy/cross-contract · vuln/logic/missing-validation · vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition**.

| Field | Value |
|---|---|
| Date | Base / attack block 51,593,878 (fork parent 51,593,877 output.txt:17) / 2026-09-21 07:51:43 UTC |
| Chain / block | Base / attack block 51,593,878 (fork parent 51,593,877 output.txt:17) / 2026-09-21 07:51:43 UTC |
| Vulnerable contract | LiquidityUnifier (holds INT MINTER_ROLE) — 0x837DBAbc4f5FA78BAF177597edbDa09645822032. Convertor 0x6b82fDFC0344Bd76d5Cb58BC24D0FfE947975516 is the supply-check bypass |
| Victim / pool | −161,265,976.195260022578593802 |
| Attacker | 0x5F7cE6395818857aC20730dc990F614356D1Ec68 |
| Attacker contract | 0x4acac3ecb4912147cbbf9dc927368a046e35b5b6 (the tx is a creation; the whole attack runs in the constructor) |
| Attack tx | 0xed62bb27bd1058d3d7cc93d55421d6d0001ced8cb4529b02773f5126a4edb08b |
| Loss | Mint 925,411,678.379023085745037207 INT, dump 161,265,976.195260022578593802 INT for 5.846988019325688317 WETH, keep 764,145,702.183763063166443405 INT output.txt:9, output.txt:10. Public figure ~$265K including the retained INT |
| Bug class | vuln/reentrancy/cross-contract · vuln/logic/missing-validation · vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-InternetToken_exp/InternetToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-InternetToken_exp" (rewrite)

Internet Token (INT, RewardToken 0x968D6A…eC19) on Base mints only from addresses that hold TOKEN_MINTER. LiquidityUnifier holds that role. Its swapV3(address token, address pool) is public. It checks that pool has code, is not on an exclusion list, and that pool.token0() / pool.token1() are {rewardToken, token} in either order. It does not check the Uniswap V3 factory. It sets currentPoolV3 = pool and calls pool.swap(...). A contract the attacker deploys passes those three checks. Its swap ignores the arguments and reenters uniswapV3SwapCallback(mintAmount, mintAmount, ""). The callback's only guard is msg.sender == currentPoolV3. That is the fake pool, so the unifier mints mintAmount INT to it output.txt:74. The one economic guard, validateSupply, snapshots totalSupply() and reverts if supply is higher after swapV3. Still inside the fake swap, before that check, the attacker calls Convertor.convert(INT, mintAmount), which burns the INT and sends the bridged token (OptimismMintableERC20 0x1D34…ff4C) the other way. Supply returns to the snapshot: 808,409,913.595513467171581989 before

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-InternetToken_exp`: loss Mint 925,411,678.379023085745037207 INT, dump 161,265,976.195260022578593802 INT for 5.846988019325688317 WETH, keep 764,145,702.183763063166443405 INT output.txt:9, output.txt:10. Public figure ~$265K including the retained INT; date Base / attack block 51,593,878 (fork parent 51,593,877 output.txt:17) / 2026-09-21 07:51:43 UTC.
- Registry classes: `vuln/reentrancy/cross-contract · vuln/logic/missing-validation · vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition`.
