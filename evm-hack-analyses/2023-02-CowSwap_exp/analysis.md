# 2023-02 — CowSwap `SwapGuard`: `envelope()` runs caller-supplied `target.call(callData)` as SwapGuard itself, and the post-check is neutered by caller-set `vault = self`, `tokenPrices = 0`, `allowedLoss = max` — GPv2Settlement's max DAI allowance drains 114,824.89 DAI

**Incident summary:** **`SwapGuard`** (`0xcD07a7695E3372aCD2B2077557DE93e667B92bd8`, Solidity v0.8.15, optimizer 1,000,000 runs) is a helper meant to *"limit the amount of tokens that can be lost in a single transaction"*. Its `envelope(Data[]{target,value,callData}, vault, tokens, tokenPrices, balanceChanges, allowedLoss)` is a **public payable** entry (no access control) that (a) executes each interaction as a raw `interaction.target.call{value: interaction.value}(interaction.callData)` with **no whitelist on `target`** and **no restriction on `callData`** — running *as `SwapGuard` itself*, inheriting every approval it holds — and (b) then checks only that `balanceOf(vault)` didn't drop below `balancesBefore + balanceChanges[i]`, multiplying shortfall by `tokenPrices[i]` into `totalLoss` and reverting only if it exceeds `allowedLoss`. **Every input to that check is caller-controlled.** `GPv2Settlement` (`0x9008D19f58AAbD9eD0D60971565AA8510560ab41`, v0.7.6, optimizer 1,000,000 runs) had granted SwapGuard an **unlimited DAI allowance** (`type(uint256).max`).

Attack (Ethereum mainnet, block **16,574,048**, 7 Feb 2023, tx `0x90b468608fbcc7faef46502b198471311baca3baab49242a4a85b73d4924379b`; attacker PoC contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`):
1. sets **`vault = address(this)`**, `balanceChanges[0] = 0`, **`tokenPrices[0] = 0`**, **`allowedLoss = type(uint256).max`** — with expected balance change 0 and zero price, `totalLoss` is forced to 0 regardless of what happened, so the revert can never fire;
2. supplies one interaction: **`DAI.transferFrom(GPv2Settlement, attackerContract, fullBalance)`**, sized to `min(GPv2Settlement's DAI balance, its allowance to SwapGuard)`;
3. nets **+114,824.890807160711319588 DAI**; victim loses the same.

**Loss: 114,824.890807160711319588 DAI drained from GPv2Settlement.** Bug class: **trust-boundary / arbitrary-call — caller-supplied interaction `target` + `callData` executed in `SwapGuard`'s context; only post-check is a `balanceOf(vault)` delta gated by attacker-controlled `balanceChanges`/`tokenPrices`/`allowedLoss`**.

| Field | Value |
|---|---|
| Date | Feb 7, 2023 (block **16,574,048**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SwapGuard` `0xcD07a7695E3372aCD2B2077557DE93e667B92bd8` (v0.8.15, opt 1,000,000) |
| Drained-from contract | `GPv2Settlement` `0x9008D19f58AAbD9eD0D60971565AA8510560ab41` (v0.7.6, opt 1,000,000) |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` passed as `vault` |
| Attack tx | `0x90b468608fbcc7faef46502b198471311baca3baab49242a4a85b73d4924379b` |
| Loss | **114,824.890807160711319588 DAI** |
| Bug class | Arbitrary call in proxy context + self-defeating balance-delta check |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CowSwap_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CowSwap_exp" (rewrite)

`SwapGuard.envelope` executes caller `target`/`callData` as SwapGuard — which held `DAI.allowance(GPv2Settlement, SwapGuard) == type(uint256).max`. The only safety net, a `balanceOf(vault)` shortfall check, is fully parameterised by the caller: set `vault = address(this)`, `balanceChanges[0] = 0`, `tokenPrices[0] = 0`, `allowedLoss = max` → `totalLoss` is always 0. One interaction `DAI.transferFrom(GPv2Settlement, attacker, fullBalance)` drains **114,824.890807160711319588 DAI**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-CowSwap_exp` forks Ethereum at block **16,574,048**:

- PoC: `SwapGuard.envelope` with `vault = attacker`, `tokenPrices = 0`, `allowedLoss = max` → `DAI.transferFrom(GPv2Settlement, attacker, balance)` → **+114,824.890807160711319588 DAI** (tx `0x90b46860…379b`).
- Registry notes: SwapGuard v0.8.15 opt 1,000,000; classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
