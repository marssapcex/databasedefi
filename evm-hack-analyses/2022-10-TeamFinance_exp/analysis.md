# 2022-10 — Team Finance: `migrate()` lets an attacker who locks any junk token migrate someone else's V2 LP through `V3Migrator` at a skewed price, and the "leftover refund" becomes the profit — ~$15.8M

**Incident summary:** On **27 October 2022** (block **15,837,893**, tx `0xb2e3ea72d353da43a2ac9a8f1670fd16463ab370e563b9b5b26119b2601277ce`), **Team Finance** — a DeFi liquidity locker — was drained of **~$15.8M** via its audited **v2 → v3 migration mechanism**: "The protocol has a flawed **`migrate()`** that is exploited to transfer real UniswapV2 liquidity to an attacker-controlled new V3 pair with skewed price, resulting in huge leftover as the refund for profit. Also, the **authorized sender check is bypassed by locking any tokens**" (PeckShield). PeckShield's breakdown: **$11.5M (V2_USDC_CAW) + $1.7M (V2_USDC_TSUKA) + $0.7M (V2_KNDX_WETH) + $1.9M (V2_FEG_WETH)**. Team Finance: "$14.5M USD of tokens were exploited through the audited v2 to v3 migration function… we have temporarily paused all activity."

The bug (SlowMist's detailed review): the contract **does not verify consistency between the migrated and locked tokens**. The attacker can **lock an arbitrary token** in the contract and then **migrate an LP token that does not belong to them**:
1. `LockToken` (`0xE2fE530C047f2d85298b07D9333C05737f1435fB`, impl `0x48d118c9185e4dbafe7f3813f8f29ec8a6248359`) trusts the caller-supplied **`pair`** parameter, which is decoupled from the deposit being migrated;
2. the attacker's own lock satisfies the "authorized sender" check that is really meant to prove ownership of the LP;
3. `migrate()` calls the Uniswap **`V3Migrator`** `0xA5644E29708357803b5A882D272c41cC0dF92B34` `migrate(params)` and `createAndInitializePoolIfNecessary` with **`noLiquidity = true`** — the attacker supplies the new pool's `sqrtPriceX96`, so a fake V3 pool is created for the real tokens at a **skewed ratio (1:100)**;
4. `V3Migrator.migrate` burns the **victim's V2 LP** (not the attacker's), adds only a tiny part of it to the V3 pool at the attacker's ratio, and **refunds the 99% "leftover" WETH/FEG** to … the caller;
5. the attacker repeats with the USDC-CAW, USDC-TSUKA, KNDX-WETH and FEG-WETH locked LPs.

Victim pools: FEG/WETH `0x854373387E41371Ac6E307A1F29603c6Fa10D872`, USDC/CAW `0x7a809081f991eCfe0aB2727C7E90D2Ad7c2E411E`, USDC/TSUKA `0x67CeA36eEB36Ace126A3Ca6E21405258130CF33C`, KNDX/WETH `0x9267C29e4f517cE9f6d603a15B50Aa47cE32278D`. Loot: **821.22 ETH + 6,539,633 DAI + 73,168,963,767,872 CAW + 0.0118 TSUKA** to attacker contract `0xcff07c4e6aa9e2fec04daaf5f41d1b10f3adadf4` (EOA `0x161cebb807ac181d5303a4ccec2fc580cc5899fd`). Team Finance later recovered ~$7M. **Loss: ~$15.8M (~$14.5M net of returned).** Bug class: **missing authorization / parameter validation — caller-supplied `pair` decoupled from the deposit being migrated**.

| Field | Value |
|---|---|
| Date | 27 October 2022 (block **15,837,893**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `LockToken` (Team Finance lock) behind proxy `0xE2fE530C047f2d85298b07D9333C05737f1435fB` — exploit-time impl `0x48d118c9185e4dbafe7f3813f8f29ec8a6248359` (v0.6.2) |
| Helper abused | Uniswap `V3Migrator` `0xA5644E29708357803b5A882D272c41cC0dF92B34` |
| Victim pools | FEG/WETH `0x8543…D872`, USDC/CAW `0x7a80…411E`, USDC/TSUKA `0x67Ce…F33C`, KNDX/WETH `0x9267…278D` |
| Attacker | EOA `0x161cebb807ac181d5303a4ccec2fc580cc5899fd`; contract `0xcff07c4e6aa9e2fec04daaf5f41d1b10f3adadf4` |
| Attack tx | `0xb2e3ea72d353da43a2ac9a8f1670fd16463ab370e563b9b5b26119b2601277ce` |
| Loss | **~$15.8M** — 821.22 ETH + 6,539,633 DAI + 73,168,963,767,872 CAW + 0.0118 TSUKA (~$11.5M CAW, $1.9M FEG, $1.7M TSUKA, $0.7M KNDX) |
| Bug class | Missing authorization / parameter validation — caller-supplied `pair` decoupled from the deposit being migrated |

## Sources (analysis articles)

1. **SlowMist** — *Analysis Review of Team Finance Exploit* — <https://slowmist.medium.com/analysis-review-of-team-finance-exploit-f439c2f63e2>
2. **PeckShield / Team Finance / Coincu** — *Team Finance Vulnerabilities Exploited By Hackers To Move Locked Liquid Tokens* — <https://coincu.com/137459-team-finance-exploited-by-hackers/>
3. **Lossless** — *Backtesting Web3 Exploits: Could the Team Finance and ASKACR hacks be prevented?* — <https://losslessdefi.medium.com/backtesting-web3-exploits-could-the-team-finance-and-askacr-hacks-be-prevented-d72fa44c88cc>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. SlowMist — "Analysis Review of Team Finance Exploit" (rewrite)

The contract **does not verify the consistency of the migrated and locked tokens**. While the remaining tokens will be refunded by the migration algorithm, **the attacker can lock an arbitrary token to migrate an LP token that does not belong to the attacker** in the contract. Analyzing the parameters reveals that the incoming `pair` does not match `token0` and `token1`, and because the incoming **`noLiquidity` is true**, the `v3Migrator.createAndInitializePoolIfNecessary` call is made and generates a **false V3 pool** for the tokens. The newly created pool's **`sqrtPriceX96` is passed in externally**; most critical, however, is `v3Migrator.migrate(params)`: the V2 LP is **burned** in `V3Migrator.migrate(params)` and the remaining liquidity added to the V3 pool according to the migration ratio and transferred back to the migrator. **The attacker's migration ratio is 1**, so after migration completes there remain **99% of the WETH and 100% of the FEG** (because fake tokens and WETH were added to increase liquidity), and the logic **transfers the remaining tokens back to the user who performed the migration**. As a result, the attacker profits illegally by **migrating LPs that do not belong to him**. Even where `token0`, `token1` and `pair` match in the second attack, the root cause is that in the migration function **the attacker could lock any token and migrate the contract's existing LP** — burning USDC-CAW LPTokens that do not belong to them while migrating only 1%.

---

## 2. PeckShield / Team Finance (via Coincu) (rewrite)

PeckShield: "@TeamFinance_ was exploited in `0xb2e3ea…`, leading to the loss of **~$15.8M**: **$11.5M (V2_USDC_CAW) + $1.7M (V2_USDC_TSUKA) + $0.7M (V2_KNDX_WETH) + $1.9M (V2_FEG_WETH)**." Team Finance: "The attacker abused its audited **version 2 to version 3 migration mechanism**… **$14.5M USD of tokens were exploited through the audited v2 to v3 migration function. We have temporarily paused all activity** through Team Finance until we are certain this exploit has been remedied." PeckShield's second tweet: "The protocol has a flawed `migrate()` that is exploited to transfer real UniswapV2 liquidity to an attacker-controlled new V3 pair with skewed price, resulting in huge leftover as the refund for profit. Also, the authorized sender check is bypassed by **locking any tokens**." Team Finance advised the exploiter to contact them for a reward payout.

---

## 3. Lossless — "Backtesting Web3 Exploits: Team Finance" (rewrite)

Team Finance was exploited on **October 27, 2022**. The **$14.5m** attack targeted the liquidity pools of four projects safeguarding funds with Team Finance: CAW lost **$11.5m**, TSUKA **$1.7m**, FEG **$1.7m**, KNDX **$0.7m** (TSUKA less impacted because of a secondary Uniswap v3 pool). The exploit was due to a flaw in `migrate()`: it was manipulated to shift authentic Uniswap V2 liquidity to an attacker-controlled V3 pair with a **distorted price**; the substantial residual was then refunded as profit, and the attacker sidestepped the "authorized sender" validation by simply **locking tokens**. Team Finance managed to return **$7m** of tokens to the four affected projects in a few days. "It would have been nearly impossible to spot this kind of bug during a contract-specific audit. Without the full workflow, it would have been extremely difficult to see how anyone could have sidestepped the `migrate()` function validations, which check if the caller is a `lockedERC20` address — an easily obtainable status within the protocol."

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-TeamFinance_exp` forks Ethereum at block **15,837,893**:

- The PoC locks junk tokens to pass the `lockedERC20` check, then calls `migrate()` with the victim `pair` and attacker-chosen `sqrtPriceX96` (`noLiquidity = true`) so `V3Migrator.migrate` burns the **victims'** V2 LPs (FEG/WETH, USDC/CAW, USDC/TSUKA, KNDX/WETH) at the skewed ratio and refunds the leftover to the attacker contract `0xcff0…adf4`: **821.22 ETH + 6,539,633 DAI + 73,168,963,767,872 CAW + 0.0118 TSUKA ≈ $15.8M** (tx `0xb2e3ea72…77ce`).
- Registry notes: `LockToken` v0.6.2 (impl), `V3Migrator` v0.7.6, proxy v0.5.3; ~$7M returned; bug class "missing authorization / parameter validation — caller-supplied `pair` decoupled from the deposit being migrated".
