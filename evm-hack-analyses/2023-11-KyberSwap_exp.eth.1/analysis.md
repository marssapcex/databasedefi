# 2023-11 — KyberSwap Elastic: `calcReachAmount` floors every reach calculation, so a swap sized to hit an initialized tick leaves `sqrtP` **one wei short** — the pool breaks without applying `liquidityNet` yet records the tick as crossed; mint a tiny LP position at that boundary and swap back: the pool **doubles** `baseL` (74,692,747,583,654,757,908 → 149,385,495,167,309,515,816) and an exact-output swap drains the pool: 2.1347 WETH + 6.365 frxETH here (part of ~$46M)

**Incident summary:** KyberSwap Elastic `Pool` (impl `0xFd7B111AA83b9b6F547E617C7601EfD997F64703`, Solidity v0.8.9, opt 500; position manager `AntiSnipAttackPositionManager` `0xe222fBE074A436145b255442D919E4E3A6c6a480`) is a Uni-V3-style concentrated-liquidity AMM where active `baseL` changes at initialized ticks by `liquidityNet`. The flaw is in `SwapMath.computeSwapStep`/`calcReachAmount` (lines 102-164): reach calculations round **down** (`mulDivFloor`) "to avoid giving away too much", so a swap sized to reach an initialized tick leaves the new `sqrtP` **one wei short**. The loop (Pool.sol:413-419) sees `sqrtP != nextSqrtP`, treats the step as *not* crossing, **breaks without applying `liquidityNet`** — yet records `currentTick` as already past the boundary (line 416). Tick bookkeeping and `baseL` are now desynchronized. Minting a tiny LP position straddling that boundary and swapping back across it makes the pool **add the position's liquidity a second time** without removing it — the trace shows active `liquidity` exactly doubling.

Attack (Ethereum mainnet, fork **18,630,391**, **22–23 November 2023**, full-incident attack tx `0x485e08dc2b6a4b3aeadcb89c3d18a37666dc7d9424961a2091d6b3696792f0f3`; attacker EOA `0x50275E0B7261559cE1644014d4b78D4AA63BE836`, contract `0xaf2acf3d4ab78e4c702256d214a3189a874cdc13`; Aave v3 flashLoanSimple of 2,000 WETH, premium 1 WETH; frxETH/WETH KS2-RT pair, token0 = frxETH, token1 = WETH): with phantom liquidity, a final exact-output swap pulls essentially all the pool's WETH out → **6.365160 frxETH + 2.134742 WETH** drained from this pool (~$23K); part of the **~$46M** multi-chain incident.

**Loss: ~$23K this pool; ~$46M total.** Bug class: **rounding/precision loss at a tick boundary → liquidity double-count → broken AMM invariant**.

| Field | Value |
|---|---|
| Date | Nov 22–23, 2023 (fork **18,630,391**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | KyberSwap Elastic `Pool` `0xFd7B111AA83b9b6F547E617C7601EfD997F64703` (v0.8.9, opt 500) |
| Position manager | `AntiSnipAttackPositionManager` `0xe222fBE0…a480` |
| Victim pool | frxETH/WETH KS2-RT pair |
| Attacker | EOA `0x50275E0B…E836` / contract `0xaf2acf3d…dc13` |
| Attack tx | `0x485e08dc2b6a4b3aeadcb89c3d18a37666dc7d9424961a2091d6b3696792f0f3` |
| Loss | **2.134742 WETH + 6.365160 frxETH (~$23K; ~$46M total)** |
| Bug class | Tick-boundary rounding double-counts liquidity |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *KyberSwap_exp.eth.1* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "KyberSwap_exp.eth.1" (rewrite)

Floor rounding leaves sqrtP 1 wei short → tick crossed without `liquidityNet` → baseL doubles → exact-output swap drains pool → **2.134742 WETH + 6.365160 frxETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-KyberSwap_exp.eth.1` forks Ethereum at block **18,630,391**:

- PoC: liquidity 74,692,747,583,654,757,908 → 149,385,495,167,309,515,816; drained 6.365160 frxETH + 2.134742 WETH (tx `0x485e08dc…f0f3`).
- Registry notes: bug class "tick-boundary precision loss".
