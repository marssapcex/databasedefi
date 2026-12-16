# 2024-05 — NORMIE (Base): on a buy, if the recipient has the `premarket_user` flag the contract **adds `amount` to its own balance out of thin air** — and the flag flips for **anyone whose received amount equals the team wallet's balance** (5,000,000 NORMIE): trigger the phantom mint, let `swapAndLiquify` swap the conjured NORMIE for WETH, `skim()` the recycling: ≈64 WETH profit, pool drained 173 → 21 WETH

**Incident summary:** **`NORMIE`** (`0x7F12d13B34F5F4f0a9449c16Bcd42f0da47AF200`, Base, Solidity v0.8.17, optimizer 200) is a tax token with auto-liquify. Inside `_transfer` (NORMIE.sol:906-912): `if (isMarketPair[sender] && !isExcludedFromFee[recipient] && premarket_user[recipient]) { _balances[address(this)] = _balances[address(this)].add(amount); }` — when a *premarket user* buys NORMIE the contract silently **adds `amount` NORMIE to its own balance** without subtracting from anyone: tokens **conjured from nothing** (`totalSupply` unchanged, sum of balances no longer matches). Becoming a `premarket_user` is meant for team wallets, but the helper (771-775) flips the flag for **anyone who receives an amount equal to the team wallet's current balance** (`amount == balanceOf(teamWalletAddress)`, attacker-controllable). The team wallet held **exactly 5,000,000 NORMIE** at the attack block. Auto-liquify triggers whenever the contract's balance exceeds `_minimumTokensBeforeSwap` (= totalSupply × 5/1000 = 5,000,000 NORMIE, line 617) on any non-buy transfer (`swapAndLiquify`, 955-988); buy/sell fees were 0 at the block (606-607), so the phantom branch is the only source. (`skim()` lets the attacker recycle.)

Attack (Base, fork at **14,952,782** (`14,952,783 − 1`), **May 28, 2024**, tx `0xa618933a0e0ffd0b9f4f0835cc94e523d0941032821692c01aa96cd6f80fc3fd`; exploiter message tx `0x587f14b7ffb30b5013ab0db02e9bc94183817ef34c24a9595f33277e752f81eb`; SushiSwap V2 NORMIE/WETH pair `0x24605E0bb933f6EC96E6bBbCEa0be8cC880F6E6f`):
1. buys with an amount equal to the team wallet's 5,000,000 NORMIE so the `premarket_user` flag flips to the attacker;
2. the premarket buy path mints the contract `amount` phantom NORMIE;
3. `swapAndLiquify` swaps the conjured NORMIE out of its own pool for WETH, and `skim()` recycles the balance to repeat;
4. pool WETH reserve drained **173.04 → 21.14 WETH (≈151.9)**; attacker spent 4.0 and netted **≈64 WETH** (rest to the project's marketing wallet), ~$490K.

**Loss: ~$490K (≈151.9 WETH LP loss).** Bug class: **logic flaw — unaccounted balance inflation ("phantom mint") gated by an attacker-controllable flag; fee-on-transfer token swapping WETH out of its own pool; `skim()` recycling**.

| Field | Value |
|---|---|
| Date | May 28, 2024 (fork **14,952,782**) |
| Chain / block | Base |
| Vulnerable contract | `NORMIE` `0x7F12d13B34F5F4f0a9449c16Bcd42f0da47AF200` (v0.8.17) |
| Victim pool | SushiSwap V2 NORMIE/WETH `0x24605E0bb933f6EC96E6bBbCEa0be8cC880F6E6f` |
| Attacker | EOA (message tx `0x587f14b7…f81eb`) |
| Attack tx | `0xa618933a0e0ffd0b9f4f0835cc94e523d0941032821692c01aa96cd6f80fc3fd` |
| Loss | **≈64 WETH net (151.9 WETH pool drain)** |
| Bug class | `premarket_user` phantom mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NORMIE_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NORMIE_exp" (rewrite)

Buy 5,000,000 NORMIE → flag flips → contract balance += amount phantom → `swapAndLiquify` + `skim` → net ~64 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-NORMIE_exp` forks Base at block **14,952,782**:

- PoC: pool WETH 173.04 → 21.14; attacker spend 4.0; net **≈64 WETH** (tx `0xa618933a…c3fd`).
- Registry notes: classes `vuln/logic/state-update · vuln/arithmetic/overflow`.
