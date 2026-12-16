# 2026-10 — GoldPesa: GoldPesa GPXHooks — TAKE_PAIR settles the shared unlock, so another position's debt cancels the burn credit

**Incident summary:** GPXHooks owns the GPX/USDC Uniswap V4 liquidity. Any swap whose beforeSwap sees block.timestamp - lastRebalance >= 1 hours calls reBalanceRoutine() → checkRebalance → reBalance (GPXHooks.sol lines 576–577 and 694–710). The burn uses modifyLiquiditiesWithoutUnlock, which does not open its own unlock. TAKE_PAIR then pulls only the PositionManager's net credit for that currency across the whole unlock. The attacker opens one unlock, flash-borrowing 175,000 USDC from Morpho first output.txt:23. Inside it they mint a WETH/USDC position at ticks [−210000, −209990], liquidity 8,346,512,432,733,306,153, token id 3,106,205, and they do not settle output.txt:36, output.txt:461. The range is entirely below spot, so the PositionManager's delta is pure USDC debt: the later burn returns amount0 = 0 and amount1 = 114,999.999186 output.txt:476. Two GPX buys of 5,500 USDC follow. The first beforeSwap does not rebalance output.txt:62. The second does output.txt:178: it burns protocol position 3,078,078 and takes only 33,868.603002 USDC back to the hook output.txt:202, output.txt:230. The missing 114,9

**Loss: 114,999.999186 USDC taken from the V4 PoolManager when the attacker burns their own unsettled WETH/USDC position output.txt:7, output.txt:481, output.txt:622.** Bug class: **vuln/logic/missing-check · vuln/logic/state-update · vuln/defi/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | Base / fork parent 52,078,501 output.txt:12 / vm.warp 1,790,946,351 = 2026-10-02 13:05:51 UTC output.txt:14 |
| Chain / block | Base / fork parent 52,078,501 output.txt:12 / vm.warp 1,790,946,351 = 2026-10-02 13:05:51 UTC output.txt:14 |
| Vulnerable contract | GPXHooks 0x4519e2b040ff1B64fa03aBe2AeF0BC99D7CcEaA8 — verified, sources/GPXHooks_4519e2/src_gpx_GPXHooks.sol |
| Victim / pool | 33,868.603002 USDC PoolManager → GPXHooks output.txt:230. The two takes sum to 148,868.602188. The hook's pre-simulation event is 148,868.602189 (1 microunit higher) output.txt:197 |
| Attacker | 0x4a5FD2e9357cC87DF4cD6A1808174DBc8646899F |
| Attacker contract | 0x3d69591a3868FE77B531187486862c459Cce4e86 |
| Attack tx | 0x5c1febd5047c2a15c37988b6abd5c8b984236dddf6fd24eed96b0f43951ad2c9 (block 52,078,502) |
| Loss | 114,999.999186 USDC taken from the V4 PoolManager when the attacker burns their own unsettled WETH/USDC position output.txt:7, output.txt:481, output.txt:622 |
| Bug class | vuln/logic/missing-check · vuln/logic/state-update · vuln/defi/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-GoldPesa_exp/GoldPesa_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-GoldPesa_exp" (rewrite)

GPXHooks owns the GPX/USDC Uniswap V4 liquidity. Any swap whose beforeSwap sees block.timestamp - lastRebalance >= 1 hours calls reBalanceRoutine() → checkRebalance → reBalance (GPXHooks.sol lines 576–577 and 694–710). The burn uses modifyLiquiditiesWithoutUnlock, which does not open its own unlock. TAKE_PAIR then pulls only the PositionManager's net credit for that currency across the whole unlock. The attacker opens one unlock, flash-borrowing 175,000 USDC from Morpho first output.txt:23. Inside it they mint a WETH/USDC position at ticks [−210000, −209990], liquidity 8,346,512,432,733,306,153, token id 3,106,205, and they do not settle output.txt:36, output.txt:461. The range is entirely below spot, so the PositionManager's delta is pure USDC debt: the later burn returns amount0 = 0 and amount1 = 114,999.999186 output.txt:476. Two GPX buys of 5,500 USDC follow. The first beforeSwap does not rebalance output.txt:62. The second does output.txt:178: it burns protocol position 3,078,078 and takes only 33,868.603002 USDC back to the hook output.txt:202, output.txt:230. The missing 114,9

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-GoldPesa_exp`: loss 114,999.999186 USDC taken from the V4 PoolManager when the attacker burns their own unsettled WETH/USDC position output.txt:7, output.txt:481, output.txt:622; date Base / fork parent 52,078,501 output.txt:12 / vm.warp 1,790,946,351 = 2026-10-02 13:05:51 UTC output.txt:14.
- Registry classes: `vuln/logic/missing-check · vuln/logic/state-update · vuln/defi/flash-loan-attack`.
