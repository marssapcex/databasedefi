# 2026-04 — giddyvaultv3_compound_auth: Giddy YieldBasis VaultV3 — EIP-712 signature only binds swap data, not token/amount/aggregator

**Incident summary:** Giddy's YieldBasis vaults (a tBTC, a cbBTC, and a WBTC vault, all sharing the GiddyVaultV3 implementation) compound their strategy rewards through a signed VaultAuth message. A keeper signs an EIP-712 authorization that carries a list of SwapInfo swap operations. The intended invariant is "only the authorized signer's swap plan is executed." The fatal flaw is that the signed struct hash binds only nonce, deadline, amount, and keccak256(dataArray) — where dataArray is the concatenation of keccak256(swap.data) for each swap. The four fields that actually define what the swap *does* — fromToken, toToken, swap.amount, and aggregator — are never hashed into the signature. Concretely, GiddyLibraryV3.executeSwap calls SafeERC20.forceApprove(IERC20(swap.fromToken), swap.aggregator, swap.amount) on the strategy before calling the aggregator. Because the attacker can freely set aggregator = <attacker contract>, amount = type(uint256).max, and fromToken = <strategy-held gauge token> while keeping the signed data hash identical, the strategy is tricked into granting a uint256.max approval on its

**Loss: ~$1.3M (in three YieldBasis gauge receipt tokens: ~3.53 g(yb-tBTC), ~6.94 g(yb-cbBTC), ~6.27 g(yb-WBTC)).** Bug class: **vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 24,942,491 / 2026-04 |
| Chain / block | Ethereum mainnet / 24,942,491 / 2026-04 |
| Vulnerable contract | GiddyVaultV3 (vault impl + 3 YieldBasis vaults) — impl 0x5f0ad32c00641d1d2bb628ff341e0d4bb4494318; tBTC vault 0x9C247ccd24c23EDDBA399701CDA24051EBF605b7 |
| Victim / pool | Before |
| Attacker | 0x81fe3d7d35dfefa15b9e6800b6aefc3358e7b156 |
| Attacker contract | 0x7326a1ab0d696ae317958d136d6e4c693ea34528 |
| Attack tx | 0x5edb66a4c2ea55bba95d36d27713e3bb1c67c3c4199a8a1759e754c6f25482e5 |
| Loss | ~$1.3M (in three YieldBasis gauge receipt tokens: ~3.53 g(yb-tBTC), ~6.94 g(yb-cbBTC), ~6.27 g(yb-WBTC)) |
| Bug class | vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-giddyvaultv3_compound_auth_exp/giddyvaultv3_compound_auth_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-giddyvaultv3_compound_auth_exp" (rewrite)

Giddy's YieldBasis vaults (a tBTC, a cbBTC, and a WBTC vault, all sharing the GiddyVaultV3 implementation) compound their strategy rewards through a signed VaultAuth message. A keeper signs an EIP-712 authorization that carries a list of SwapInfo swap operations. The intended invariant is "only the authorized signer's swap plan is executed." The fatal flaw is that the signed struct hash binds only nonce, deadline, amount, and keccak256(dataArray) — where dataArray is the concatenation of keccak256(swap.data) for each swap. The four fields that actually define what the swap *does* — fromToken, toToken, swap.amount, and aggregator — are never hashed into the signature. Concretely, GiddyLibraryV3.executeSwap calls SafeERC20.forceApprove(IERC20(swap.fromToken), swap.aggregator, swap.amount) on the strategy before calling the aggregator. Because the attacker can freely set aggregator = <attacker contract>, amount = type(uint256).max, and fromToken = <strategy-held gauge token> while keeping the signed data hash identical, the strategy is tricked into granting a uint256.max approval on its

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-giddyvaultv3_compound_auth_exp`: loss ~$1.3M (in three YieldBasis gauge receipt tokens: ~3.53 g(yb-tBTC), ~6.94 g(yb-cbBTC), ~6.27 g(yb-WBTC)); date Ethereum mainnet / 24,942,491 / 2026-04.
- Registry classes: `vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/logic/missing-validation`.
