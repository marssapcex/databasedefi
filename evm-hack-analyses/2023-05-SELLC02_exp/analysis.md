# 2023-05 — SELLC / QIQI StakingRewards (variant 2): `claim(token, token1)` quotes the staked principal's reward through `router.getAmountsOut(..., [token1, token])` using an **attacker-chosen** `token1` — seed a QIQI/TOKENA pair at 10,000:100 wei, claim 10 stakes with TOKENA as quote, and mint 2,083.33 QIQI from the pool: +1,983.33 QIQI

**Incident summary:** **`StakingRewards`** (`0xeaF83465025b4Bf9020fdF9ea5fB6e71dC8a0779`, Solidity v0.8.4, optimizer 200 runs) computes `claim(address token, address token1)` by asking the PancakeSwap router for the spot price of the staked principal **denominated in a token (`token1`) that the caller passes in as a free argument**: `getTokenPrice(token1, token, banOf)` is `router.getAmountsOut(banOf, [token1, token])[1]` — a raw spot quote with no oracle, no TWAP, no validation that `token1` is a legitimate reward-denomination asset. The payout `send = price / RATE_DAY` is multiplied by accrued time and paid in `token` (QIQI, a `SellToken` `0x0B464d2C36d52bbbf3071B2b0FcA82032DCf656d`, v0.8.16).

Attack (BSC, block **28,187,317**, May 2023, txs `0xfe80df5d689137810df01e83b4bb51409f13c865e37b23059ecc6b3d32347136` and `0x8a453c61f0024e8e11860729083088507a02a38100da8b0c3b2d558788662fa0`; attacker EOA `0xa3aa817587556C023e78B2285D381C68CEe17069`, contracts `0x9a366027…2e3c`, `0xc2f54422…429c`; QIQI/SELLC pair `0x56712D77e5048d025946cC9d1987c5Dc72b37F49`; flash from PancakeV3 QIQI pool `0x4B1aC1E4B828EBC81FcaC587BEf64e4aDd1dBCEc`):
1. **stakes legitimately** — 10 positions of 100 USDT (≈1,000 USDT, mostly recycled into the QIQI/SELLC pool by `stake()`) to obtain `stakedOf > 0` and a referral up-chain;
2. **mints a worthless token `TOKENA`** and, inside the flash-loan callback, creates a brand-new QIQI/TOKENA pair seeded at an extreme ratio **10,000 QIQI : 100 wei TOKENA** — making TOKENA's spot price in QIQI astronomical;
3. **calls `claim(QIQI, TOKENA)`** for every staked position — `send` explodes;
4. mints ≈**2,083.33 QIQI** from the StakingRewards reserve across 10 claims + referral, netting **+1,983.33 QIQI** (the pool held ~34.36M QIQI).

**Loss: ~1,983.33 QIQI net (≈2,083.33 minted; USD unclear).** Bug class: **price/oracle manipulation via a caller-supplied valuation token + a permissionless `claim()` reward formula reading a spot AMM price**.

| Field | Value |
|---|---|
| Date | May 2023 (fork block **28,187,317**) |
| Chain / block | BSC |
| Vulnerable contract | `StakingRewards` `0xeaF83465025b4Bf9020fdF9ea5fB6e71dC8a0779` (v0.8.4, opt 200) |
| Reward token | QIQI `0x0B464d2C36d52bbbf3071B2b0FcA82032DCf656d` (v0.8.16); SELLC `0xa645995e…BADe4` |
| Pair / flash | QIQI/SELLC pair `0x56712D77…7F49`; PancakeV3 QIQI pool `0x4B1aC1E4…BCEc` |
| Attacker | EOA `0xa3aa8175…7069`; contracts `0x9a366027…2e3c`, `0xc2f54422…429c` |
| Attack txs | `0xfe80df5d…7136`, `0x8a453c61…2fa0` |
| Loss | **+1,983.33 QIQI** |
| Bug class | Attacker-chosen valuation token in `claim()` spot pricing |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SELLC02_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SELLC02_exp" (rewrite)

`claim(token, token1)` prices via `getAmountsOut(banOf, [token1, token])` with `token1` attacker-chosen. Stake 10×100 USDT → create QIQI/TOKENA pair at 10,000:100 wei → claim 10× → **+1,983.33 QIQI**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-SELLC02_exp` forks BSC at block **28,187,317**:

- PoC: stake 1,000 USDT → fake pair → `claim(QIQI, TOKENA)` ×10 → 2,083.33 QIQI minted, **+1,983.33 QIQI** net (txs `0xfe80df5d…`, `0x8a453c61…`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/logic/missing-validation · vuln/logic/reward-calculation`.
