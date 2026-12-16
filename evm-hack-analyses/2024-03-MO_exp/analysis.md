# 2024-03 — MO (Optimism): `Loan.price()` reads the live MO/USDT pair, and every `borrow()` **burns 90% of the borrowed MO out of that same pair** (`sync()`), leaving USDT intact — price rises on each borrow; and `redeem()` returns **100%** of the MO collateral while repaying only the USDT principal — loop `borrow → redeem` 72× to grind the MO reserve to ~2, then one final borrow: 572,316 USDT

**Incident summary:** The **`Loan`** contract (`0xAe7b6514Af26BcB2332FEA53B8Dd57bc13A7838E`, inherits `Vault`, Optimism, Solidity v0.8.20, optimizer 1/200) prices its borrows off the live MO/USDT Uniswap-V2 pair (`0x4a6E0fAd381d992f9eB9C037c8F78d788A9e8991`) via **`price()`** (contracts_Loan.sol:177-185). But every **`borrow()` burns 90% of the borrowed MO directly out of that same pair** (`claim(... BURN ...)` + `sync()`, lines 305-308) while leaving the USDT reserve untouched — so `price()` (= USDT-per-MO) **rises on every single borrow**, with no external swap needed. Worse: **`redeem()` returns the entire MO collateral** `(amount * redeemRate) / BASE` with `redeemRate = 10000` (lines 344-363, 62) while only requiring repayment of `order.total` USDT (the principal). So the same chunk of MO can be posted as collateral over and over, each cycle shrinking the pair's MO reserve and lifting `price()`, so the same collateral buys a larger USDT loan.

Attack (Optimism, block **117,395,511**, ~**Mar 14, 2024**, tx `0x4ec3061724ca9f0b8d400866dd83b92647ad8c943a1c0ae9ae6c9bd1ef789417`; MO token `Token` at `0x61445C…`, 4 decimals):
1. loops `borrow → redeem` **72 times**, grinding the pair's MO reserve from ~4.48B down to ~2;
2. takes one final un-redeemed borrow at the degenerate price (~155,000× the starting price);
3. a 3-MO swap siphons the remaining USDT out of the pair;
4. net **572,316.44 USDT** from a starting balance of 0 (the only seeded input, 62.15M MO, fully recovered).

**Loss: ~572,316 USDT.** Bug class: **business-logic flaw — oracle `price()` read from an AMM pair whose reserve the protocol itself burns down on every borrow, plus a borrow/redeem loop with 100% collateral return**.

| Field | Value |
|---|---|
| Date | ~Mar 14, 2024 (block **117,395,511**) |
| Chain / block | Optimism |
| Vulnerable contract | `Loan` `0xAe7b6514Af26BcB2332FEA53B8Dd57bc13A7838E` (v0.8.20) |
| Victim pool / fund | MO/USDT pair `0x4a6E0fAd381d992f9eB9C037c8F78d788A9e8991` + Loan USDT |
| Attacker | PoC `contractTest` |
| Attack tx | `0x4ec3061724ca9f0b8d400866dd83b92647ad8c943a1c0ae9ae6c9bd1ef789417` |
| Loss | **+572,316.44 USDT** |
| Bug class | Self-burning pair oracle + redeem loop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MO_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MO_exp" (rewrite)

72× `borrow → redeem` burns the pair's MO → `price()` climbs → final borrow + swap → **572,316 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-MO_exp` forks Optimism at block **117,395,511**:

- PoC: MO reserve ~4.48B → ~2; 62.15M MO seeded and recovered; net **+572,316.44 USDT** (tx `0x4ec30617…9417`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition`.
