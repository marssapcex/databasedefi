# 2024-10 — P719 (BSC): the token is its own exchange — send BNB = buy, `transfer` back = sell — and on every sell it **burns ~95% of the incoming tokens while pricing the payout as if they stayed in the pool**, shrinking the token side of the curve far faster than the BNB side: flash 4,000 WBNB, buy in 47 calls (3,440 BNB), sell back in 100 small slices for 3,987.80 BNB: +547.18 BNB

**Incident summary:** **`P719`** (`0x6bEee2B57b064EAC5F432FC19009E3E78734Eabc`, BSC, **unverified**) is a "tax + burn" token that doubles as its own DEX: sending BNB to the contract acts as a **buy** (its `fallback` mints P719, forwards a fixed BNB slice to internal recipients, sends the buyer ~92.8% of the minted tokens); `transfer`ring P719 back acts as a **sell** (burns ~95%, takes ~5% as fees, pays BNB from an internal "vault" `0x99CD…16e62` funded by prior buyers). The fatal flaw: **on every sell the contract burns the bulk of the incoming tokens, but prices the payout as if those tokens stayed in the pool** — the token side of the curve shrinks far faster than the BNB side, so each P719 sold is paid at a *higher* effective BNB price than a constant-product curve would give. Buying cheaply (minting fresh supply) then dumping in many small slices extracts more BNB than was put in — the surplus being earlier honest buyers' BNB.

Attack (BSC, block **43,023,423** (fork at **43,023,422**), **Oct 11, 2024**, tx `0x9afcac8e82180fa5b2f346ca66cf6eb343cd1da5a2cd1b5117eb7eaaebe953b3`; attacker EOA `0xfeb19ae8c0448f25de43a3afcb7b29c9cef6eff6`, contract `0x3f32c7cfb0a78ddea80a2384ceb4633099cbdc98`; flash source PancakeV3 WBNB pool `0x172fcD…f546f849`, 4,000 WBNB, fee 0.4):
1. flash-borrows **4,000 WBNB** and unwraps;
2. **buys** P719 in **47 separate calls** (14× 10 BNB warm-up + 33× 100 BNB = **3,440 BNB**), each buy minting fresh P719 across many throw-away contracts;
3. consolidates all P719 into one address and **sells back in 100 small slices**, over-priced → **3,987.80 BNB** (+547.80 BNB gross);
4. repays the 4,000.4 WBNB flash loan, routes the leftover through its own throw-away pair and `removeLiquidityETH`: **+547.18 BNB (~$312K)**.

**Loss: 547.18 BNB (~$312K).** Bug class: **broken internal-AMM invariant: sell price set from a BNB reserve not reduced proportionally to the tokens the contract burns on every sell**.

| Field | Value |
|---|---|
| Date | Oct 11, 2024 (block **43,023,423**) |
| Chain / block | BSC |
| Vulnerable contract | `P719` `0x6bEee2B57b064EAC5F432FC19009E3E78734Eabc` (unverified) |
| Victim | P719 internal vault `0x99CD…16e62` |
| Flash source | PancakeV3 WBNB pool `0x172fcD…f849` (4,000 WBNB) |
| Attacker | EOA `0xfeb19ae8…eff6` / contract `0x3f32c7cf…dc98` |
| Attack tx | `0x9afcac8e82180fa5b2f346ca66cf6eb343cd1da5a2cd1b5117eb7eaaebe953b3` |
| Loss | **+547.18 BNB (~$312K)** |
| Bug class | Burn-priced sell over-pays |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *P719Token_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "P719Token_exp" (rewrite)

Buy in 47 calls, sell in 100 slices — burn shrinks token reserve but payout priced as if not → +547 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-P719Token_exp` forks BSC at block **43,023,422**:

- PoC: 3,440 BNB buys, 3,987.80 BNB sells; net **+547.18 BNB** (tx `0x9afcac8e…53b3`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/logic/incorrect-order-of-operations`.
