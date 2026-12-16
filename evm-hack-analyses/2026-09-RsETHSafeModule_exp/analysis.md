# 2026-09 — RsETHSafeModule: rsETH Safe drain — Router multicall treats a self-call as authorized and the enabled module delegatecalls a recipe

**Incident summary:** A whale Safe held 53,402.655157601774360853 aEthrsETH and had enabled a custom module, 0xeA18B13d.... That module will act on the Safe when the Router calls it. The Router will act for anyone who calls multicall with the target set to the Router itself, because its auth check short-circuits on target == address(this). The attack is two nested multicalls and nothing else the attacker is allowed to do: 1. Outer: ROUTER.multicall(ROUTER, [inner]). Target is the Router, so the caller check passes. 2. Inner, now executing as the Router: multicall(MODULE, [forwardPayload]). The module sees msg.sender == Router and forwards execTransactionFromModuleReturnData(RecipeExecutor, 0, executeRecipe(...), 1) into the Safe. 3. The trace shows RecipeExecutor.execute(...) [delegatecall] [output.txt:417]. The recipe runs in the Safe's storage context and moves aEthrsETH. One of the Safe's own follow-up calls approves the Permit2-style spender for exactly 2,899.999999999997756820 aEthrsETH [output.txt:443]. The same module payload without the outer self-wrap reverts [output.txt:392], and the Safe balanc

**Loss: 2,899.999999999997756821 aEthrsETH pulled from the victim Safe (~2,900 rsETH, reported ~$7.73M–$7.8M). Safe before: 53,402.655157601774360853. After: 50,502.655157601776604032 [output.txt:357].** Bug class: **vuln/access-control/auth-bypass · vuln/auth/caller-check · vuln/logic/self-call**.

| Field | Value |
|---|---|
| Date | Ethereum (chain id 1) / example tx block 25,980,525, fork parent 25,980,524 / 15 September 2026 |
| Chain / block | Ethereum (chain id 1) / example tx block 25,980,525, fork parent 25,980,524 / 15 September 2026 |
| Vulnerable contract | Multicall Router 0x4f0055926c839D1d960a82CBF84E2eE933958ebC (multicall(address,bytes[]), selector 0x00c25829). Unverified |
| Victim / pool | 0x40E93a52F6Af9fCD3b476aeDADD7FeABD9f7AbA8 (Gnosis Safe proxy, singleton 0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552) |
| Attacker | Example tx is the Yoink frontrunner 0xFDe0d1575Ed8E06FBf36256bcdfA1F359281455A, who captured ~2,882.37 rsETH. Later copycats 0x0dC2c5D6b05A317076CF501f7E7be36a5dfe9b66 and 0x2f7e143e27F2fa26Ef3B8AC72698F1D321422f67 hit an already-drained Safe. The bug is permissionless; the PoC uses a fresh EOA |
| Attacker contract | PoC deploys RsETHSafeModuleAttacker. The real tx used the caller's prepared contract plus a Uniswap v4 pool of "Permissionless Attacker Token" to unwind aEthrsETH into rsETH. That MEV leg is not what this test asserts |
| Attack tx | 0x0e7680b06cb8a6f86c149d9ba90d98e3d334e7b072dde03909d43fcfd98a8705 |
| Loss | 2,899.999999999997756821 aEthrsETH pulled from the victim Safe (~2,900 rsETH, reported ~$7.73M–$7.8M). Safe before: 53,402.655157601774360853. After: 50,502.655157601776604032 [output.txt:357] |
| Bug class | vuln/access-control/auth-bypass · vuln/auth/caller-check · vuln/logic/self-call |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-RsETHSafeModule_exp/RsETHSafeModule_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-RsETHSafeModule_exp" (rewrite)

A whale Safe held 53,402.655157601774360853 aEthrsETH and had enabled a custom module, 0xeA18B13d.... That module will act on the Safe when the Router calls it. The Router will act for anyone who calls multicall with the target set to the Router itself, because its auth check short-circuits on target == address(this). The attack is two nested multicalls and nothing else the attacker is allowed to do: 1. Outer: ROUTER.multicall(ROUTER, [inner]). Target is the Router, so the caller check passes. 2. Inner, now executing as the Router: multicall(MODULE, [forwardPayload]). The module sees msg.sender == Router and forwards execTransactionFromModuleReturnData(RecipeExecutor, 0, executeRecipe(...), 1) into the Safe. 3. The trace shows RecipeExecutor.execute(...) [delegatecall] [output.txt:417]. The recipe runs in the Safe's storage context and moves aEthrsETH. One of the Safe's own follow-up calls approves the Permit2-style spender for exactly 2,899.999999999997756820 aEthrsETH [output.txt:443]. The same module payload without the outer self-wrap reverts [output.txt:392], and the Safe balanc

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-RsETHSafeModule_exp`: loss 2,899.999999999997756821 aEthrsETH pulled from the victim Safe (~2,900 rsETH, reported ~$7.73M–$7.8M). Safe before: 53,402.655157601774360853. After: 50,502.655157601776604032 [output.txt:357]; date Ethereum (chain id 1) / example tx block 25,980,525, fork parent 25,980,524 / 15 September 2026.
- Registry classes: `vuln/access-control/auth-bypass · vuln/auth/caller-check · vuln/logic/self-call`.
