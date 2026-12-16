# 2023-12 — MAMO (Matmo): `giveaway()`/`giveawayOne()` mint for an arbitrary address gated only by `_liquidity[_msgSender()] == 1`, and a **whitelisted helper `BuyToken` exposes a permissionless `BuyToken(pair)`** that calls `giveawayOne` twice — 95M MAMO to the caller plus 9.5M into the pair; dump into MAMO/USDT: 5,683 USDT → +5.7958 WBNB

**Incident summary:** **`MAMO`** ("Matmo", `0x4341bdCEd3908A45835C67A2DbBDe2d2dAA6645D`, Solidity v0.8.18, optimizer off) exposes mint-like **`giveaway()` / `giveawayOne()`** (MAMO.sol:329-382) that emit `Transfer(0x0, addr, amount)` and credit a "treasury" balance for an arbitrary address and amount. The **only gate** is `_liquidity[_msgSender()] == 1` — a manual whitelist of "liquidity" addresses. A helper contract `0xa915Bb6D5C117fB95E9ac2edDaE68AAd5EdB5841` (unverified) is on that whitelist and exposes a **permissionless `BuyToken(address pair)`** that invokes `giveawayOne` twice: minting **95,000,000 MAMO to `msg.sender`** and **9,500,000 MAMO into the target pair**. Because `balanceOf` counts treasury "fund" credits as spendable (`_balances[account] + getTreasury(account)`, MAMO.sol:438-450), the minted tokens are immediately transferable.

Attack (BSC, block **34,083,189**, **Dec 5, 2023**, tx `0x189a8dc1e0fea34fd7f5fa78c6e9bdf099a8d575ff5c557fa30d90c6acd0b29f`; attacker EOA `0x829fe73463ceae6579973b8bcd1e018976040ec4`, contract `0xd7a7d90b63da1b4e7ef79cb36935d38af0d6d0b4`; DODO DVM flash 19 WBNB `0xD534fAE6…0Dd7`; MAMO/USDT pair `0x5813d7818c9d8F29A9a96B00031ef576E892DEf4`):
1. flash-loans **19 WBNB**, unwraps to BNB;
2. calls `BuyToken{value: 19 BNB}(pair)` → **95M MAMO** minted to itself, **9.5M MAMO** injected into the pair;
3. `pair.swap()` sells 9.5M MAMO → **5,683.06 USDT**;
4. USDT → WBNB = 24.7958 WBNB; repays 19 → **+5.7958 WBNB** plus 95,000,000 undumped MAMO (~$3.3K).

**Loss: ~$3.3K (5,683 USDT out; net +5.7958 WBNB).** Bug class: **broken access control on mint — a whitelisted "buy" trampoline that forwards to an unauthenticated `giveawayOne` mint**.

| Field | Value |
|---|---|
| Date | Dec 5, 2023 (block **34,083,189**) |
| Chain / block | BSC |
| Vulnerable contract | `MAMO` `0x4341bdCEd3908A45835C67A2DbBDe2d2dAA6645D` (v0.8.18) |
| Mint trampoline | `BuyToken` `0xa915Bb6D5C117fB95E9ac2edDaE68AAd5EdB5841` |
| Victim pool | MAMO/USDT pair `0x5813d7818c9d8F29A9a96B00031ef576E892DEf4` |
| Flash-loan source | DODO DVM `0xD534fAE6…0Dd7` |
| Attacker | EOA `0x829fe734…0ec4` / contract `0xd7a7d90b…d0b4` |
| Attack tx | `0x189a8dc1e0fea34fd7f5fa78c6e9bdf099a8d575ff5c557fa30d90c6acd0b29f` |
| Loss | **+5.7958 WBNB + 95M MAMO** |
| Bug class | Public `BuyToken` → `giveawayOne` mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MAMO_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MAMO_exp" (rewrite)

`BuyToken(pair)` mints 95M MAMO + 9.5M to pair → dump 9.5M → 5,683 USDT → **+5.7958 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-MAMO_exp` forks BSC at block **34,083,189**:

- PoC: 19 WBNB flash; 5,683.06 USDT drained; net **+5.7958 WBNB** + 95,000,000 MAMO (tx `0x189a8dc1…b29f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/broken-logic`.
