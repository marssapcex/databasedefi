# 2023-12 — GoodDollar `GoodCompoundStakingV2`: its COMP harvest sells the whole balance on Uni V2 COMP→WETH→DAI with **`minOut = 0`**, and the only guard (`0.3%` of the pool's **current** reserve) is computed from the live manipulable reserve — crash COMP/WETH, push the cap up, and `collectInterest([staking ×5])` (no whitelist) fires five slippage-free dumps: +250.63 COMP

**Incident summary:** GoodDollar's **`GoodCompoundStakingV2`** (impl `0x4A37A8D7cdb43D89b4DBD7ecFAEaF9bD39E24929`, proxy `0x7b7246C78e2F900D17646FF0CB2EC47…`, Solidity v0.8.8, opt 1) earns COMP from Compound; when interest is harvested the staking contract **sells its entire COMP balance on Uniswap V2 (COMP → WETH → DAI) with the minimum-output argument hard-coded to `0`** (`redeemUnderlyingToDAI`, GoodCompoundStakingV2.sol:142-147). The only guard, `maxSafeTokenAmount` (UniswapV2SwapHelper.sol:19-42), caps the swap at `maxLiquidityPercentageSwap = 0.3%` of the pool's **current** reserve — which an attacker who first crashes the COMP/WETH pool pushes up along with the (now worthless) COMP price. The harvest is also permissionless: `GoodFundManager.collectInterest()` (`0x0c6C80D2061afA35E160F3799411d83BDEEA0a5A`, lines 221-249) accepts a **caller-supplied list of staking contracts with no whitelist check**.

Attack (Ethereum mainnet, fork at **18,759,540**, Dec 2023, tx `0x1106418384414ed56cd7cbb9fedc66a02d39b663d580abc618f2d387348354ab`; attacker EOA `0xdfab184bc668f16c1cb949228068588106924569`, contract `0x2d89fb83c66b6c7c35818382517959e33a655b13`; profit receiver `0xa8Ca14Af…f8DD`; Balancer flash of COMP + WETH and a nested SushiSwap flash swap; victim pool Uni V2 COMP/WETH `0xCFfDdeD873554F362Ac02f8Fb1f02E5ada10516f`):
1. **crashes the pool**: swaps 20,096.81 COMP → 38.25 WETH, taking COMP reserve 1,764.50 → 21,861.31 and WETH 41.62 → 3.37 (COMP ~22× too cheap);
2. **force-distributes COMP** into the staking contract via `Comptroller.claimComp` (268.53 COMP landed there);
3. **triggers `collectInterest([staking ×5], true)`** — each `collectUBIInterest` sells ~65.58 COMP at minOut 0 into the skewed pool;
4. unwinds the sandwich, repays → **+250.63 COMP (≈ $13K)**.

**Loss: ~$13K (250.63 COMP).** Bug class: **price-oracle/slippage manipulation — protocol-side swap with `minOut = 0` into a reserve-skewed AMM pool**.

| Field | Value |
|---|---|
| Date | Dec 2023 (fork at **18,759,540**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `GoodCompoundStakingV2` `0x4A37A8D7cdb43D89b4DBD7ecFAEaF9bD39E24929` (v0.8.8) |
| Trigger | `GoodFundManager.collectInterest()` `0x0c6C80D2…0a5A` |
| Victim pool | COMP/WETH pair `0xCFfDdeD873554F362Ac02f8Fb1f02E5ada10516f` |
| Attacker | EOA `0xdfab184b…4569` / contract `0x2d89fb83…5b13` |
| Attack tx | `0x1106418384414ed56cd7cbb9fedc66a02d39b663d580abc618f2d387348354ab` |
| Loss | **+250.63 COMP (~$13K)** |
| Bug class | `minOut = 0` harvest into crashed pool |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GoodCompound_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GoodCompound_exp" (rewrite)

Crash COMP/WETH → `claimComp` → `collectInterest([staking ×5])` minOut=0 dumps → **+250.63 COMP**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-GoodCompound_exp` forks Ethereum at block **18,759,540**:

- PoC: reserves 1,764.50 → 21,861.31 COMP and 41.62 → 3.37 WETH; net **+250.63** (tx `0x11064183…54ab`).
- Registry notes: classes `vuln/defi/slippage · vuln/oracle/spot-price`.
