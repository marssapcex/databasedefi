# 2023-01 — GDS: `pureUsdtToToken()` quotes GDS from the live PancakeSwap pair, so a 600,000 USDT ramp inflates `100 USDT → GDS` from ~19 to ~1,762 GDS (~92×) — 100 throwaway `ClaimReward` clones push the inflated GDS to `dead` and the attacker nets ~207,248.32 USDT

**Incident summary:** **`GDSToken.pureUsdtToToken(uAmount)`** (`0xC1Bb12560468fb255A8e8431BDF883CC4cB3d278`, Solidity v0.8.0, optimizer 1, 200 runs) is a `view` that quotes a USDT amount into GDS by calling the PancakeSwap V2 router's `getAmountsOut` on the *live* **GDS/USDT pair** `0x4526C263571eb57110D161b41df8FD073Df3C44A` — a classic manipulable spot oracle. That quote is wired into two sensitive paths: `_activateAccount` uses `pureUsdtToToken(minUsdtAmount)` (a fixed `100 * 1e18` USDT) to decide whether a transfer to `dead` is "big enough" to mark an account activated and credit the inviter tree, and the project's reward helper **`ClaimReward`** uses it to convert a nominal 100 USDT of reward into the amount of GDS it pushes to `dead` via `GDS.transfer(dead, GDS.pureUsdtToToken(100 * 1e18))`. GDS sent to `dead` accrues into the `_refreshDestroyMiningAccount` mining ledger.

Attack (BSC, forked at block **24,449,918**, Jan 2023; reference txs `0xf9b6cc083f6e0e41ce5e5dd65b294abf577ef47c7056d86315e5e53aa662251e` and `0x2bb704e0d158594f7373ec6e53dc9da6c6639f269207da8dab883fc3b5bf…`; flash sources Saddle-style `SwapFlashLoan` `0x28ec0B36F0819ecB5005cAB836F4ED5a2eCa4D13` 2,063,196.66 USDT and DODO DVM `0x26d0c625e5F5D6de034495fbDe1F6e9377185618` 315,517.00 USDT):
1. nests the two flash loans; inside the DODO callback swaps **600,000 USDT → GDS**, ramming USDT into the pair, so `pureUsdtToToken(100e18)` returns ≈**1,762 GDS** per call instead of the resting ≈19 GDS (~92× inflation);
2. spawns **100 throwaway `ClaimReward` clones** in `ClaimRewardFactory`, transferring each a sliver of LP and GDS, then calls `transferToken()` — which ships the inflated **~1,762 GDS** to `dead` (crediting mining rewards) and forwards the clone's LP balance back to the attacker, repeated 100×;
3. unwinds the inflated mining rewards, repays the flash loans, and nets **~207,248.32 USDT** (`207248323853403323395141` raw).

**Loss: ~207,248.32 USDT net profit to the attacker (≈$207K at the time); the two real-world txs drained multiple GDS pools.** Bug class: **manipulable spot price oracle — `pureUsdtToToken` uses PancakeSwap `getAmountsOut` on the live GDS/USDT pair; a flash-loan price ramp inflates the USDT→GDS conversion that gates reward/activation accounting**.

| Field | Value |
|---|---|
| Date | Jan 2023 (fork block **24,449,918**) |
| Chain / block | BSC |
| Vulnerable contract | `GDSToken` `0xC1Bb12560468fb255A8e8431BDF883CC4cB3d278` (v0.8.0, opt 1, 200) — `pureUsdtToToken()` |
| Victim pool | GDS/USDT pair `0x4526C263571eb57110D161b41df8FD073Df3C44A` + GDS reward distribution to `dead` |
| Flash-loan sources | Saddle-style `SwapFlashLoan` `0x28ec0B36F0819ecB5005cAB836F4ED5a2eCa4D13` (2,063,196.66 USDT) + DODO DVM `0x26d0c625e5F5D6de034495fbDe1F6e9377185618` (315,517.00 USDT) |
| Attacker | PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` + 100 `ClaimReward` clones |
| Attack txs | `0xf9b6cc083f6e0e41ce5e5dd65b294abf577ef47c7056d86315e5e53aa662251e`, `0x2bb704e0d158594f7373ec6e53dc9da6c6639f269207da8dab883fc3b5bf…` |
| Loss | **~207,248.32 USDT net** |
| Bug class | Manipulable spot price oracle (`getAmountsOut`) feeding reward accounting |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GDS_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GDS_exp" (rewrite)

`GDSToken.pureUsdtToToken` quotes GDS from the live GDS/USDT pair via the PancakeSwap router. Both `_activateAccount` and `ClaimReward` rely on it. By ramping the pair with 600,000 USDT inside nested flash loans (Saddle 2,063,196.66 USDT + DODO 315,517 USDT), `pureUsdtToToken(100e18)` rises from ~19 to ~1,762 GDS (~92×). The attacker spawns 100 `ClaimReward` clones, each calling `transferToken()` to push the inflated GDS to `dead` (crediting mining rewards) and return the LP to the attacker. After 100 iterations and unwinding, net **~207,248.32 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-GDS_exp` forks BSC at block **24,449,918**:

- PoC: Saddle 2,063,196.66 USDT + DODO 315,517 USDT → 600,000 USDT → GDS ramp → 100× `ClaimReward` → ~1,762 GDS/100 USDT to `dead` → **207,248.32 USDT net**.
- Registry notes: GDSToken v0.8.0 opt 1; bug class "manipulable spot price oracle".
