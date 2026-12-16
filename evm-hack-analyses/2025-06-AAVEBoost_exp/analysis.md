# 2025-06 — AaveBoost (ETH): `proxyDeposit(asset, recipient, amount)` is permissionless, accepts `amount = 0`, and adds a fixed `REWARD` (0.3 AAVE) **from its own balance** with no per-caller cap — loop `proxyDeposit(AAVE, attacker, 0)` 163× to siphon the subsidy pot: 48.6 AAVE (~$14.8K)

**Incident summary:** `AaveBoost` (`0xd2933c86216dC0c938FfAFEca3C8a2D6e633e2cA`, Ethereum, Solidity **v0.8.4**, optimizer 200; contracts_AaveBoost.sol:17-32, 43-55) is a thin "deposit booster" in front of `AavePool` (Bribe pool `0xf36F3976f288b2B4903aca8c177efC019b81D88B`, receipt wrapperAaveToken `0x740836C95C6f3F49CccC65A27331D1f225138c39`). When a user deposits AAVE through it, it adds a fixed bonus `REWARD = 0.3 AAVE` **from its own balance** so the user is credited `amount + REWARD`. `proxyDeposit` has **three fatal omissions**: (1) **no access control**; (2) **no requirement that the caller actually contributes** — `amount = 0` accepted, minting 0.3 AAVE of receipt tokens for free; (3) **no per-caller or global cap** — the only stop is `aave.balanceOf(this) >= REWARD`. Missing auth + missing per-caller accounting on a self-funded subsidy.

Attack (Ethereum mainnet, block **22,685,443**, **2025-06-12** (ts 1749694667), tx `0xc4ef3b5e39d862ffcb8ff591fbb587f89d9d4ab56aec70cfb15831782239c0ce`; attacker EOA `0x5D4430D14aE1d11526ddAc1c1eF01DA3b1DaE455`, contract `0x8fa5cf0aa8af0e5adc7b43746ea033ca1b8e68de`):
1. calls `proxyDeposit(AAVE, attacker, 0)` **163 times** — each call moves 0.3 AAVE of the booster's reserve into the pool credited to the attacker (booster held 48.9486 AAVE → left 0.3486);
2. redeems the receipt tokens for the underlying AAVE;
3. walks away with **≈48.6 AAVE (~$14.8K)**.

**Loss: ~$14.8K (≈48.6 AAVE).** Bug class: **missing access control / missing per-caller accounting on a self-funded subsidy (logic flaw)**.

| Field | Value |
|---|---|
| Date | 2025-06-12 (block **22,685,443**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `AaveBoost` `0xd2933c86216dC0c938FfAFEca3C8a2D6e633e2cA` (v0.8.4) |
| Connected pool | AavePool/Bribe `0xf36F3976f288b2B4903aca8c177efC019b81D88B` |
| Attacker | EOA `0x5D4430D1…E455` / contract `0x8fa5cf0a…68de` |
| Attack tx | `0xc4ef3b5e39d862ffcb8ff591fbb587f89d9d4ab56aec70cfb15831782239c0ce` |
| Loss | **≈48.6 AAVE (~$14.8K)** |
| Bug class | Permissionless boosted deposit loop |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-AAVEBoost_exp/AAVEBoost_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "AAVEBoost_exp" (rewrite)

163× `proxyDeposit(AAVE, attacker, 0)` → 0.3 AAVE subsidy each → redeem → 48.6 AAVE (~$14.8K).

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-AAVEBoost_exp` forks Ethereum at block **22,685,443**:

- PoC: booster 48.9486 AAVE → 0.3486; **48.6000 AAVE removed** (tx `0xc4ef3b5e…c0ce`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/reward-calculation`.
