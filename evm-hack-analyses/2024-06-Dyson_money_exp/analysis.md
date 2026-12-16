# 2024-06 — Dyson.money (BSC): `harvest()` is **permissionless** and dumps ~$33k of pending DYS rewards into the strategy's `want` LP in one tx while the vault's share `totalSupply` is unchanged — hold ~99.95% of the (near-empty) vault, deposit 0.000823 LP, harvest, withdraw everything: $31,184

**Incident summary:** **`DysonVault`** (impl `0x6e668080FF8Fa5F606cDC200229d054Aa5B8Fb13`, proxied at `0x2836B64a39d5…`) is a Beefy-style auto-compounding vault on BSC: it mints share tokens against `balance()` — the `want` LP held by the vault + its strategy — and lets anyone redeem shares for a proportional slice (DysonVault.sol:116-132). Its strategy **`StrategyCommonSolidlyHybridPoolLPOvernight`** (impl `0xaFF18b43Dfb44d9b56C2B88e8569b3B0880C2a56`, v0.8.17, optimizer 1; `want` = Solidly/Cone stable `USDPlus/USD+` pair `0x1561D9618dB2Dcfe954f5D51f4381fa99C8E5689`) has a **fully permissionless `harvest()`** (StrategyCommonSolidlyHybridPoolLP.sol:133-135) that claims the strategy's accumulated reward tokens (**87,796 DYS — worth tens of thousands of dollars**), converts them into `usdPlus`/`usdtPlus`, and **adds them as fresh liquidity directly into `want`** (StrategyCommonSolidlyHybridPoolLPOvernight.sol:99-113) — the whole harvested value lands in the strategy's `want` position in a single transaction while the vault's share `totalSupply()` is unchanged. The vault held almost nothing at the attack block (strategy held just **1.02e12 wei of LP**, a fraction of a cent).

Attack (BSC, block **39,684,702**, **June 2024**, tx `0xbac614f4d103939a9611ca35f4ec9451e1e98512d573c822fbff70fafdbbb5a0`; attacker EOA `0x4ced363484dfebd0fab1b33c3eca0edca44a346c`, contract `0x00db72390c1843de815ef635ee58ac19b54af4ef`; USD+ Exchange impl `0x3f2FeD6FB49Ddc76e4C5CE5738C86704567C4D87`):
1. **becomes the dominant shareholder** — deposits **0.000823 LP** and mints **0.000804 vault shares**;
2. **calls permissionless `harvest()`**, dumping ~$33k of pending DYS into `want`: the strategy's LP position explodes from `1.02e12` to `1.715e16` wei;
3. **withdraws all shares**, redeeming **0.01712 LP** — essentially the entire strategy position (owns ~99.95% of `balance()`);
4. unwinds: burns LP for `usdPlus`/`usdtPlus`, `redeem()`s for **15,003 USDT + 18,001.8 USDC**;
5. net **≈ $31,184 (≈52 BNB)** from $1,820 seed — the protocol's entire pending yield.

**Loss: ~$31,184 (~52 BNB).** Bug class: **permissionless reward harvest into a vault with no harvest-front-running protection (yield-share inflation / "harvest sandwich")**.

| Field | Value |
|---|---|
| Date | June 2024 (block **39,684,702**) |
| Chain / block | BSC |
| Vulnerable contract | strategy `0xaFF18b43Dfb44d9b56C2B88e8569b3B0880C2a56` (v0.8.17); `DysonVault` |
| Victim pool | Solidly/Cone `USDPlus/USD+` `0x1561D9618dB2Dcfe954f5D51f4381fa99C8E5689` |
| Attacker | EOA `0x4ced3634…346c` / contract `0x00db72390…4ef` |
| Attack tx | `0xbac614f4d103939a9611ca35f4ec9451e1e98512d573c822fbff70fafdbbb5a0` |
| Loss | **≈$31,184 (15,003 USDT + 18,001.8 USDC)** |
| Bug class | Harvest sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Dyson_money_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Dyson_money_exp" (rewrite)

Deposit 0.000823 LP → permissionless `harvest()` adds ~$33k → withdraw ~99.95% of vault.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-Dyson_money_exp` forks BSC at block **39,684,702**:

- PoC: 910 USDT/USDC in → 15,003 USDT + 18,001.8 USDC out; net **+14,093.00 | +17,091.80** (tx `0xbac614f4…b5a0`).
- Registry notes: classes `vuln/defi/sandwich-attack · vuln/access-control/missing-auth`.
