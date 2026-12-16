# 2025-06 — HoldSafe (BSC): `Stake(usdtAmount, referrer)` prices **stake size and referral reward** via PancakeSwap `getAmountsOut` on a spot HS/WBNB/USDT route — move the reserves one block with a flash loan so cheap attacker-controlled HS "donates" a large USDT notional: 6.9668 WBNB

**Incident summary:** **Hold_Safe** (`0x2496b87189d5ae18d4d83b8a7039b0c8a07d98d4`, BSC, Solidity `^0.8.26`) is a staking/"donation" contract: a user calls `Stake(usdtAmount, referrer)` to "donate" a USDT-denominated amount (capped at `maximumDeposit = 2000 USDT`); the contract does not actually take USDT — instead it **prices the stake and the referral reward via PancakeSwap `getAmountsOut` on a spot HS/WBNB/USDT route**, i.e. from the candidate's own token balance and manipulable reserves. A one-block flash-loan reserve move makes cheap, attacker-controlled HS count as a large USDT notional (oracle price-manipulation / spot-price / flash-loan / price-calculation), letting the attacker over-credit the stake and pay out a referral reward to itself.

Attack (BSC, block **51,758,376**, **2025-06**, tx `0xa9b4cead820eaa750d72cd4ba4ba4d926c2db867746c637a1642ea4ab9721399`; attacker EOA `0x0a4125690753b6cc82cadbca0f0899eb2025acb0`, contract `0x8b6dc9db598ecc3aa36d3eddebe9a9dd36e2bd7d`):
1. flash-swaps to skew the HS/WBNB/USDT spot reserves so HS is valued at a high USDT notional;
2. calls `Stake(...)` with the self-referral set — stake value and referral reward priced off the manipulated route;
3. unwinds and nets **6.9668 WBNB (~$4,824.96)**.

**Loss: ~4,824.96 USD (6.9668 WBNB).** Bug class: **stake size and referral reward priced via a spot `getAmountsOut` route**.

| Field | Value |
|---|---|
| Date | 2025-06 (block **51,758,376**) |
| Chain / block | BSC |
| Vulnerable contract | Hold_Safe `0x2496b87189d5ae18d4d83b8a7039b0c8a07d98d4` (^0.8.26) |
| Attacker | EOA `0x0a412569…acb0` / contract `0x8b6dc9db…bd7d` |
| Attack tx | `0xa9b4cead820eaa750d72cd4ba4ba4d926c2db867746c637a1642ea4ab9721399` |
| Loss | **6.9668 WBNB (~$4,824.96)** |
| Bug class | Spot-oracle referral staking |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-HoldSafe_exp/HoldSafe_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "HoldSafe_exp" (rewrite)

Skew HS/WBNB/USDT spot reserves → `Stake` with self-referral prices HS high → unwind → +6.9668 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-HoldSafe_exp` forks BSC at block **51,758,376**:

- PoC: **6.9668 WBNB (~$4,824.96)** (tx `0xa9b4cead…1399`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/defi/flash-loan-attack · vuln/logic/price-calculation`.
