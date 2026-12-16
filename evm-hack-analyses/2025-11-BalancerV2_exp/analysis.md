# 2025-11 — Balancer V2 ComposableStablePool (ETH): rate-scaled `_upscale`/`_downscale` rounding is systematically one wei in the swapper's favor — hundreds of BPT↔token micro-swaps in one `batchSwap` drain rate-provided pools: ~$120M

**Incident summary:** Balancer V2 prices every pool in 18-decimal fixed point by **upscaling** raw amounts with a per-token `scalingFactor`, running StableMath, then **downscaling** back. `BasePool` rounds all of these the same direction and explicitly assumes the error is irrelevant ("there's no rounding error unless `_scalingFactor()` is overriden", BasePool.sol:680-686). `ComposableStablePool` **does** override the scaling factor: `ComposableStablePoolRates._scalingFactors` (ComposableStablePoolRates.sol:296-306) multiplies the base factor by each token's **market rate** (osToken ≈ 1.0581, wstETH ≈ 1.2181) → a **non-integer scaling factor** — and then `_upscale = mulDown`, `_downscaleUp = divUp`, `_downscaleDown = divDown` each drop or add ~1 wei, in a direction **systematically favorable to the swapper** on BPT join/exit swaps (rounding / precision loss).

Attack (Ethereum mainnet, fork at **23,717,396** (= attack block − 1), **Nov 3, 2025**, tx `0x6ed07db1a9fe5c0794d44cd36081d6a6df103fab868cdd75d581e3bd23bc9742` plus withdrawal `0xd1552072…`; attacker EOA `0x506D1f9EFe24f0d47853aDca907EB8d89AE03207`, contract `0x54B53503c0e2173Df29f8da735fBd45Ee8aBa30d`, beneficiary `0xAa760D53541d8390074c61DEFeaba314675b8e3f`; example pools osETH/wETH `0xDACf5Fa19b1f720111609043ac67A9818262850c` and wstETH/wETH `0x93d199263632a4EF4Bb438F1feB99e57b4b5f0BD`; Balancer V2 Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8`):
1. submits **one `batchSwap` of hundreds of BPT↔token micro-swaps** (`toInternalBalance = true`) that leaks a wei per swap;
2. **Phase 1** splits the real reserves into tiny exit-swap amounts, shaving 1% repeatedly so the residual falls toward a small `initBalance`;
3. **Phase 2** runs a tuned ping-pong of `GIVEN_OUT` token→token swaps (two BPT join+exit legs each) with a `trickAmt` derived from the scaling factor, netting a little extra BPT/token per round;
4. **Phase 3** empties the residual reserve; value lands in the attacker's Vault internal balance, then `manageUserBalance(WITHDRAW_INTERNAL)` ships it to the beneficiary;
5. PoC recovers **~6,588 WETH + 6,851 osETH + 4,227 wstETH + BPT** from two pools; on-chain the routine hit every rate-provided pool: **~$120M total**.

**Loss: ~$120M.** Bug class: **accumulated rounding error / broken invariant — "negligible rounding" assumption violated by a non-integer rate scaling factor**.

| Field | Value |
|---|---|
| Date | Nov 3, 2025 (fork block **23,717,396**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Balancer V2 `ComposableStablePool` (v0.7.1, optimizer 1 run) |
| Victim pools (PoC) | osETH/wETH `0xDACf5Fa1…850c`; wstETH/wETH `0x93d19926…f0BD` |
| Shared infra | Balancer V2 Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8` |
| Attacker | EOA `0x506D1f9E…3207` / contract `0x54B53503…a30d` |
| Attack tx | `0x6ed07db1a9fe5c0794d44cd36081d6a6df103fab868cdd75d581e3bd23bc9742` |
| Loss | **~$120M total** |
| Bug class | Rounding / precision loss |

## Sources (analysis articles)

1. **Registry write-up** — `2025-11-BalancerV2_exp/BalancerV2_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BalancerV2_exp" (rewrite)

Non-integer rate scalingFactor + downward rounding → one-wei leak per BPT join/exit → `batchSwap` of hundreds of micro-swaps → internal balance → ~$120M across pools.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-11-BalancerV2_exp` forks Ethereum at block **23,717,396**:

- PoC: **~6,588 WETH + 6,851 osETH + 4,227 wstETH + BPT** from 2 pools; **~$120M** total on-chain (tx `0x6ed07db1…9742`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
