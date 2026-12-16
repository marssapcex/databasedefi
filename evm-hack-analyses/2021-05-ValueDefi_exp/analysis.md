# 2021-05 — Value DeFi vSafe WBNB vault: inflated shares via Alpaca's mid-`work()` ibBNB price

**Incident summary:** Value DeFi's `VSafeVaultWBNB` is a multi-strategy vault (at the time: Alpaca Finance and CDO.Finance). Its `balance()` sums the vault's own WBNB plus the balance reported by each strategy; a deposit mints shares as a fraction of that balance. One strategy held Alpaca Finance's **ibBNB**. Value DeFi assumed a **fixed price for ibBNB** relative to WBNB. But Alpaca's `Vault.work()` moves WBNB to a worker and updates the **debt value only at the end**, so during a callback from inside `work()` — triggered through an attacker-deployed **malicious token** whose `approve()` is called by the strategy — the pool balance reads **lower than reality**. On **7 May 2021** at 20:13 UTC the attacker, using the same address that later hit Rari, called Alpaca's `work()` with malicious strategy data; while the vault's `balance()` was understated the attacker deposited **1,456.58 WBNB** and received **2,083.95 vSafeWBNB** shares (≈44% over-issue), then withdrew **2,144.41 WBNB** by burning them — **+687.83 WBNB** in one round. The attacker repeated the deposit/withdraw pair **9 times**, taking **5,345.314 WBNB** in total from the vault (registry PoC: 396.17 shares for 273.81 WBNB net deposit, ~+122 WBNB per iteration). Alpaca's own funds were not affected; the flaw was in Value DeFi's integration assumptions. Inspex's advice: keep a last-known price reference, and Alpaca changed its strategy so only whitelisted workers can call it and parameters are read from the worker.

| Field | Value |
|---|---|
| Date | 7 May 2021, starting 20:13:06 UTC (publicly disclosed 8 May) |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **7,223,029** |
| Vulnerable contract | `VSafeVaultWBNB` — `0xD4BBF439d3EAb5155Ca7c0537E583088fB4CFCe8` (bug in shared `VSafeVaultBase._deposit`); controller `0x2b4f87d9d0a32a04b2d045fd5927cb57bedb076e`; strategy `0xb43410A271C71f2FDA2D1ED9C1165e924Be159D9` |
| Mis-priced external | Alpaca Finance `ibBNB` `0xd7D069493685A581d27824Fc46EdA46B7EfC0063` + its `PancakeswapV2Worker` `0x7Af938f0EFDD98Dc513109F6A7E85106D26E16c4` (strategy `0xE38EBFE8F314dcaD61d5aDCB29c1A26F41BEd0Be`, impl `0x77d23aFF…FB40e`) |
| Attacker EOA | `0xCB36b1ee0Af68Dce5578a487fF2Da81282512233` (the same address as the Rari attacker) |
| Attacker contracts | malicious token `0x4269e4090FF9dFc99D8846eB0D42E67F01C3AC8b`; payload/helpers as listed by Inspex |
| Attack tx (registry) | `0xa00def91954ba9f1a1320ef582420d41ca886d417d996362bf3ac3fe2bfb9006` (round 5 in Inspex's table; same tx appears twice in their list) |
| Loss | **5,345.314 WBNB** across 9 rounds (Inspex); registry single-iteration over-mint ≈ 122 WBNB (~44%); independent estimates put the broader Value DeFi incident at ~$11M (the vSwap pools) |
| Bug class | Vault share accounting trusting a flash-manipulable external strategy price (integration-level re-entrancy) |

## Sources (analysis articles)

1. **Inspex** — *ValueDeFi's Invalid Share Calculation Exploit In-depth Analysis*, 9 May 2021 — <https://inspexco.medium.com/value-defis-invalid-share-calculation-exploit-in-depth-analysis-1c8f97c1416e>
2. **Alpaca Finance / Inspex** — follow-up note on the Alpaca-side permissions change (contained in the Inspex article, §5)

> The sections below are full English rewrites of the articles (facts, figures and addresses preserved; wording is our own). The original article at the link above is the authoritative text.

---

## 1. Inspex — "ValueDeFi's Invalid Share Calculation Exploit In-depth Analysis" (rewrite)

### 1. TL;DR

- At the time of the exploit (started **20:13:06 UTC on 7 May 2021**), ValueDeFi's multi-strategy WBNB vault had two live strategies: **Alpaca Finance** and **CDO.Finance**.
- An incorrect assumption by ValueDeFi regarding **Alpaca Finance's ibBNB price** led to the share count being miscalculated, **inflating the vSafeVault BNB shares** the attacker received on deposit.
- The attacker then redeemed the inflated shares for BNB, causing loss of funds in ValueDeFi's BNB vault.
- Only ValueDeFi's funds were affected. **Funds in Alpaca Finance were safe.**
- A similar attack vector happened on the Rari Capital exploit, by the same attacker on Ethereum.

### 2. Related BSC addresses

- Attacker wallet: `0xcb36b1ee0af68dce5578a487ff2da81282512233`
- Attacker malicious token: `0x4269e4090FF9dFc99D8846eB0D42E67F01C3AC8b`
- Malicious token–WBNB PCS LP: `0xbfa618f7b7078be3b00f5ccfb85907083efab9f0`
- Alpaca Vault: `0xd7D069493685A581d27824Fc46EdA46B7EfC0063`
- Alpaca PancakeswapV2Worker: `0x7Af938f0EFDD98Dc513109F6A7E85106D26E16c4`
- Alpaca PancakeswapV2StrategyAddBaseTokenOnly: `0xE38EBFE8F314dcaD61d5aDCB29c1A26F41BEd0Be`
- Value VSafeVaultWBNB: `0xd4bbf439d3eab5155ca7c0537e583088fb4cfce8`
- Value VSafeVaultController: `0x2b4f87d9d0a32a04b2d045fd5927cb57bedb076e`
- Value StrategyAlpacaWBNB: `0xb43410A271C71f2FDA2D1ED9C1165e924Be159D9`

### 3.1 Abusing Alpaca Vault `work()` to hijack execution flow

In Alpaca Finance users can open a leveraged yield-farming position using the `work()` function, where the pool can be selected dynamically using the farming token.

**Attack prerequisite:** a token with a specially written `approve()` function must be deployed.

**Steps:** the attacker called `work()` on Alpaca's WBNB Vault contract with malicious data encoded in the `data` variable, which is passed to the worker's `work()` (`PancakeswapV2Worker`). In the worker, `data` is decoded into `strat` and `ext`: `strat` is the strategy address, and the worker checks that it is an approved strategy (so it cannot be arbitrarily manipulated), while `ext` is passed on to `execute()` in the decoded strategy. In the strategy (`PancakeswapV2StrategyAddBaseTokenOnly`), the `ext` data had a malicious `farmingToken` address embedded. When the contract called the malicious token's `approve()`, the attacker used that execution to interact with the `VSafeVaultWBNB` contract (see also tx `0x5c378271c66c6f95ad220d1c61d82c4a48384bebb960d825a36ae134206636e1`).

So the cross-contract execution happened during the phase where **the token balance inside the Alpaca vault had been transferred to the worker but the debt value had not yet been updated**. Alpaca Finance's contracts have re-entrancy protections so tokens inside the Alpaca vault are safe from such attacks — but **Value's integration of this vault had a loophole**. The attacker called Alpaca's WBNB Vault with malicious input, gaining the ability to execute functions on the ValueDeFi platform during the period when not all variables were fully updated, so that ValueDeFi's calculations were wrong.

### 3.2 Invalid share calculation in Value's vSafe vault

ValueDeFi's `VSafeVaultWBNB` is a multi-strategy vault that compounds users' funds to multiple destinations by selecting the best strategy. Its incorrect assumption about the balance in the Alpaca vault miscalculated the shares issued, causing loss to the vault's funds.

**Attack prerequisite:** the current best strategy must be a pool other than the Alpaca Vault.

**Steps:** tokens can be deposited via `depositFor()`, which checks the deposit cap, gets the pool balance via `balance()`, then passes it to `_deposit()`. The `balance()` function sums the base token in the vault contract plus the balance of the token in each strategy pool, minus pending compound. Because the WBNB of the Alpaca vault had been transferred to the Alpaca worker while the debt value was not yet updated, the pool balance was **less than the actual value**. `_deposit()` then transfers the deposited base token and computes how many shares to mint — and because the pool balance was understated, **more shares were minted**.

Using this, the attacker deposited **1,456.58 WBNB** and gained **2,083.95 `vSafeWBNB`** tokens; in the next transaction the attacker burned those tokens and withdrew **2,144.41 WBNB** — gaining **687.83 WBNB** in that round.

### 4. Attack summary

The attacker repeated these steps **9 times**, gaining **5,345.314 WBNB** in total from the `VSafeVaultWBNB` contract. Round transactions (deposit / withdraw pairs) start with `0xa00def91…` / `0xa2351f51…` and run through pairs such as `0x7fa89e3e…` / `0x06924f18…`, `0x9e2415b6…` / `0x42d15407…`, `0xf70f42b8…` / `0x5ee774a1…`, `0x5c378271…` / `0x158c9fe2…`, `0x7ea068a5…` / `0x02a28e42…`, `0xa493449f…` / `0xc00cb160…` and `0x951425a5…` / `0x03658a91…`.

### 5. Actions taken by Alpaca Finance

Inspex worked with Alpaca Finance from 8 May 2021. Alpaca's team said the strategies were intentionally designed as a library other protocols could integrate — a common open-source approach to DeFi interoperability. Inspex suggested changing the contract permissions to prevent similar attacks on platforms building on Alpaca without proper oversight. Together they worked out a solution: **the strategy now only reads baseToken and `farmingToken` from the Worker contract, and only whitelisted workers can interact with the strategy.**

### 6. Recommendations for ValueDeFi

For future integrations, keep the **last known price** of any asset as a reference; if the price changes abnormally due to malicious manipulation, pause or reject operations; review the assumption that external share tokens are always 1:1 with their underlying; and add circuit breakers around strategy balance reads.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-05-ValueDefi_exp` replays one iteration on a BSC fork at block **7,223,029**:

- The harness uses `work()`-style callback to enter the vault while the strategy price is understated; a **273.81 WBNB** net deposit mints **396.17 vSafeWBNB** shares (~44% over-issue), and burning them returns the extra WBNB (≈+122 WBNB per iteration).
- Live total: **5,345.314 WBNB** across 9 rounds (Inspex); the registry figure is consistent with ~1/9 of that.
- Registry compiler facts: vault v0.6.12 with optimizer 999999 runs; PoC harness 0.8.10; the attack transaction used in the PoC is `0xa00def91954ba9f1a1320ef582420d41ca886d417d996362bf3ac3fe2bfb9006`.
