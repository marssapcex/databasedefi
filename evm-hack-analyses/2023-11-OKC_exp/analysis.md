# 2023-11 — OKC: permissionless `processLPReward()` computes each holder's reward from their **current** LP balance divided by the pair's **current** `totalSupply`, with no snapshot or lock — mint 225,705 LP (~93% of supply) in the same tx, claim, burn LP; the only guard, an `extcodesize` holder filter, is bypassed by registering from inside a contract's **constructor** (extcodesize == 0): 6,268.10 USDT

**Incident summary:** **`OKC`** (`0xABba891c633Fb27f8aa656EA6244dEDb15153fE0`, Solidity v0.8.5, optimizer off) runs a "hold LP, earn OKC" program in its **`MinerPool`** (`0x36016C4F0E0177861E6377f73C380c70138E13EE`, holding 8.36M OKC treasury). The payout **`processLPReward()`** is **permissionless** and computes each holder's reward from their **current** PancakeSwap LP balance divided by the pair's **current** `totalSupply`, with no snapshot, time-lock or minimum holding period (lines 1226-1246): `amount = pairTokenBalance * _lpBal / pairTotalSupply; token.transfer(_addr, amount * 1 / 100)`. The only guard — `LPRewardProcessor.addHolder()` rejecting contract addresses via `extcodesize` (lines 1304-1316) — is bypassed by registering the holder **from inside a contract's own constructor**, where `extcodesize(self) == 0`.

Attack (BSC, block **33,464,598**, **14 Nov 2023**, tx `0xd85c603f71bb84437bc69b21d785f982f7630355573566fa365dbee4cd236f08`; USDT/OKC pair `0x9CC7283d8F8b92654e6097acA2acB9655fD5ED96`; chain of DODO + PancakeV3 flash loans ~2.75M USDT):
1. **pre-positions** USDT+OKC at two pre-computed CREATE addresses, then deploys `AttackContract2` at each — each constructor pushes tokens into the pair, triggering OKC's add-liquidity hook → `addHolder(self)` passes the `extcodesize` filter;
2. swaps 130,000 USDT → 27,264 OKC, draining the pair's OKC reserve to ~2,015 OKC (price spikes);
3. mints **225,705 LP** ≈ **93%** of the pair's 242,391 LP supply;
4. calls `processLPReward()` → payouts from the MinerPool treasury; controls **104,610.64 OKC** before final sell, net **≈ 6,268.10 USDT (~$6.3K)** after repaying loans.

**Loss: ~$6.3K (6,268.10 USDT).** Bug class: **instantaneous-balance reward accounting (no LP snapshot/lock) + `extcodesize`-during-construction holder-filter bypass, amplified by flash loans**.

| Field | Value |
|---|---|
| Date | Nov 14, 2023 (block **33,464,598**) |
| Chain / block | BSC |
| Vulnerable contract | `OKC` `0xABba891c633Fb27f8aa656EA6244dEDb15153fE0` (v0.8.5, opt off) — `processLPReward` |
| Reward treasury | `MinerPool` `0x36016C4F0E0177861E6377f73C380c70138E13EE` |
| Victim pool | USDT/OKC pair `0x9CC7283d…ED96` |
| Attack tx | `0xd85c603f71bb84437bc69b21d785f982f7630355573566fa365dbee4cd236f08` |
| Loss | **+6,268.10 USDT** |
| Bug class | Instant LP-balance reward + constructor filter bypass |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OKC_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OKC_exp" (rewrite)

Constructor-registered holder → 225,705 LP (93%) → `processLPReward()` → 104,610.64 OKC → **+6,268.10 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-OKC_exp` forks BSC at block **33,464,598**:

- PoC: 104,610.64 OKC controlled; net **≈ 6,268.10 USDT** (tx `0xd85c603f…6f08`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/reward-calculation`.
