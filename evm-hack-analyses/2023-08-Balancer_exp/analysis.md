# 2023-08 — Balancer Boosted Pools: swap out nearly all `bb-a-USDC` BPT to drive `virtualSupply` → 0, then a "give-in" swap that rounds the USDC payout **down to 0** still burns BPT — `getRate()` jumps 1.0 → **40.24**, cached by the `bb-a-USD` StablePhantom meta-pool; swap a few thousand BPT for 139,430 bb-a-DAI + 218,721 bb-a-USDT: ~$343K slice (~$2.1M total)

**Incident summary:** A Balancer V2 **Linear Pool** (`bb-a-USDC` `AaveLinearPool` `0x9210F1204b5a24742Eba12f710636D76240dF3d0`, Solidity v0.7.1, opt 9999) exposes `getRate() = (nominalMain + wrapped) / virtualSupply` (lines 546-567), where `virtualSupply = totalSupply − BPT-held-by-Vault` (656-668). The attacker drives the denominator toward zero by swapping out almost all circulating BPT, then does a "give-in" swap of more BPT whose USDC payout **rounds down to literally 0** in `LinearMath._calcMainOutPerBptIn` (142-157). That adds value to the pool while burning even more virtual supply, so `getRate()` jumps from ~1.0 to **40.24** (`TokenRateCacheUpdated … rate: 40240000000000000000`). The parent **`bb-a-USD` StablePhantomPool** (`0x7B50775383d3D6f0215A8F290f2C9e2e…`) caches that rate on the next touch (`_updateTokenRateCache` → `provider.getRate()`, lines 743-752), mis-valuing `bb-a-USDC` at 40.24× inside the meta-pool.

Attack (Ethereum mainnet, fork block **18,004,651**, August 2023, tx `0x2a027c8b915c3737942f512fc5d26fd15752d0332353b3059de771a35a606c2d`; attacker EOA `0xed187f37e5ad87d5b3b2624c01de56c5862b7a9b`, contract `0x2100dcd8758ab8b89b9b545a43a1e47e8e2944f0`; pools `bb-a-USDC` id `…0fc` and `bb-a-USD` id `…0fe`; Aave 300,000 USDC flash loan):
1. drain `virtualSupply` and round the give-in swap to 0 → `getRate()` = 40.24;
2. the meta-pool caches the poisoned rate;
3. swap a few thousand `bb-a-USDC` for **139,430 bb-a-DAI + 218,721 bb-a-USDT**; unwind to real DAI/USDT, repay the 0.15 USDC premium;
4. ends with **120,388.65 DAI + 222,757.22 USDT ≈ $343K** in this slice; **~$2.1M** across all affected boosted pools.

**Loss: ~$2.1M total; $343K reproduced in PoC.** Bug class: **manipulable instantaneously-computed share price (`getRate()`) + rounding-to-zero precision loss → cross-pool oracle/cache poisoning**.

| Field | Value |
|---|---|
| Date | August 2023 (fork block **18,004,651**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `bb-a-USDC` `AaveLinearPool` `0x9210F1204b5a24742Eba12f710636D76240dF3d0` (v0.7.1) |
| Victim pools | `bb-a-USDC` linear id `…0fc`, `bb-a-USD` StablePhantom `0x7B507753…C9e2e` id `…0fe` |
| Attacker | EOA `0xed187f37…7a9b` / contract `0x2100dcd8…44f0` |
| Attack tx | `0x2a027c8b915c3737942f512fc5d26fd15752d0332353b3059de771a35a606c2d` |
| Loss | **~$343K slice (~$2.1M total)** |
| Bug class | Linear-pool `getRate()` inflation / rounding to zero |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Balancer_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Balancer_exp" (rewrite)

virtualSupply → 0 + zero-payout give-in → rate 40.24 → meta-pool caches it → 139,430 bb-a-DAI + 218,721 bb-a-USDT → **$343K** (≈$2.1M total).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-Balancer_exp` forks Ethereum at block **18,004,651**:

- PoC: rate `40240000000000000000`; attacker ends **120,388.65 DAI + 222,757.22 USDT** (tx `0x2a027c8b…6c2d`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/arithmetic/precision-loss · vuln/arithmetic/rounding`.
