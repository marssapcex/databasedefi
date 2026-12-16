# 2025-07 — StrategyLlamaLendConvex (ETH): a dust deposit into the Yearn V3 tokenized strategy minted shares whose 3-arg `redeem` redeemed the strategy's **entire Curve Lend/Convex position** — share accounting vs underlying realized redemption mismatch: 563.12 USDC

**Incident summary:** `StrategyLlamaLendConvex` (`0x75b7DB3e11138134fe4744553b5e5e3D6546d289`, impl `0xD377919FA87120…`, Ethereum, `^0.8.18` over Yearn's `tokenized-strategy`/`tokenized-strategy-periphery`) is a Yearn V3 tokenized strategy with **crvUSD** as asset: it puts crvUSD into a **Curve Lend vault** (ERC-4626), stakes the resulting LP into **Convex** (`booster.deposit(pid, ..., true)`), and reports total assets as `balanceOfAsset() + valueOfVault()`, where `valueOfVault() = vault.convertToAssets(balanceOfVault() + balanceOfStake())`. **The flaw is in the strategy/base-layer combination**: `_freeFunds` uses `vault.previewWithdraw(assets)` to decide how many Curve Lend shares to unstake, while the default 3-argument `redeem` accepts a share amount whose rounding/precision against the strategy's own share accounting and the Curve Lend vault's realized redemption is mismatched — a **dust deposit** mints shares that redeem for the strategy's whole position (incorrect state transition / slippage / precision loss).

Attack (Ethereum mainnet, fork block **22,929,492**, **2025-07**, tx `0x2ff7c23dca7e9a86c70004696802cbd37d6a77fc4f3e02522b16617045b764f6`; attacker EOA `0x29Bd2258485Da9f4224A99c512e14D4F64d81a50`, contract `0x2114Ab8Bb9b69545A5C0923E63687Ee8CdAd269E`):
1. swaps **124 USDC** (6 dec) into **~0.000123 crvUSD** (123,411,030,236,456 wei) via Uniswap V3;
2. deposits that dust into the strategy, receiving strategy shares;
3. calls `redeem` — the share accounting lets it redeem the strategy's entire Curve Lend/Convex position;
4. drains **563.12 USDC** (~563 crvUSD) of the strategy's assets.

**Loss: 563.12 USDC.** Bug class: **permissionless `deposit`/`redeem` path trusted share accounting while the redeem accepted a dust-share amount redeeming the whole position**.

| Field | Value |
|---|---|
| Date | 2025-07 (fork block **22,929,492**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | StrategyLlamaLendConvex `0x75b7DB3e11138134fe4744553b5e5e3D6546d289` (impl `0xD377919F…`) |
| Attacker | EOA `0x29Bd2258…1a50` / contract `0x2114Ab8B…269E` |
| Attack tx | `0x2ff7c23dca7e9a86c70004696802cbd37d6a77fc4f3e02522b16617045b764f6` |
| Loss | **563.12 USDC** |
| Bug class | Dust-share whole-position redeem |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-StrategyLlamaLendConvex_exp/StrategyLlamaLendConvex_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "StrategyLlamaLendConvex_exp" (rewrite)

Swap 124 USDC → 0.000123 crvUSD → deposit dust → redeem whole Curve Lend/Convex position → 563.12 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-StrategyLlamaLendConvex_exp` forks Ethereum at block **22,929,492**:

- PoC: **563.12 USDC** drained (tx `0x2ff7c23d…64f6`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/defi/slippage · vuln/logic/price-calculation · vuln/arithmetic/precision-loss`.
