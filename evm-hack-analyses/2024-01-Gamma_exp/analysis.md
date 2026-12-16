# 2024-01 — Gamma Strategies (UniProxy/Hypervisor): deposit validation (`Clearing.clearDeposit`) and share minting both price the vault from the pool's **instantaneous `slot0()`** — the TWAP `checkPriceChange` guard doesn't stop a same-block skew — flash 3M USDT + 2M USDC.e, skew the Algebra USDT/USDC.e pool, deposit lopsided (1 wei USDT : …), withdraw pro-rata: ~$6.3M across Hypervisors (211.93 WETH here)

**Incident summary:** Gamma's **`UniProxy`** (`0x1F1Ca4e8236CD13032653391dB7e9544a6ad123E`, Solidity v0.7.6, opt 800) and **`Hypervisor`** vaults manage Uni-V3/Algebra liquidity. `UniProxy.deposit` asks `Clearing.clearDeposit` to validate the deposit ratio, then the Hypervisor mints LP shares; **both steps read the pool's instantaneous price**: `Hypervisor.deposit` computes `price` from `currentTick()` (= `pool.slot0()`) and `getTotalAmounts()` values both positions at live `slot0()` sqrtPrice; `Clearing.clearDeposit`'s "Improper ratio" gate calls `getDepositAmount → applyRatio(total0, total1)` off the same spot-derived totals (Clearing.sol:112-204). The only defense, `checkPriceChange` — a TWAP-vs-spot comparison gated by `twapCheck`/`twapOverride` (211-223) — has a wide `priceThreshold` and long `twapInterval` and does not stop a same-block spot skew on a tight, deep stable pool.

Attack (Arbitrum, fork at **166,873,291**, **Jan 4, 2024**, tx `0x025cf2858723369d606ee3abbc4ec01eab064a97cc9ec578bf91c6908679be75`; attacker EOA `0x5351536145610aa448a8bf85ba97c71caf31909c`, contract `0xfd42cba85f6567fef32bab24179de21b9851b63e`; victim vault USDT/USDC.e `Hypervisor` `0x61A7b3dae70D943C6f2eA9ba4FfD2fEcc6AF15E4`; manipulated Algebra pool `0x3AB5DD69950a948c55D1FBFb7500BF92B4Bd4C48`):
1. flash-loans **3,000,000 USDT** (Uni V3 WETH/USDT) and **2,000,000 USDC.e** (Balancer);
2. swaps in the Algebra pool to skew its spot price so the vault's reported `total0:total1` ratio lands inside the narrow deposit-ratio window for a lopsided deposit (**1 wei USDT : …**);
3. deposits the lopsided basket → receives LP shares priced on the skewed totals;
4. unwinds the skew and withdraws pro-rata → **211.93 WETH** kept by the attack contract; **~$6.3M** across Gamma's affected Hypervisors.

**Loss: ~$6.3M across vaults; 211.93 WETH this vault.** Bug class: **spot-price LP-share inflation (oracle/price manipulation of vault accounting)**.

| Field | Value |
|---|---|
| Date | Jan 4, 2024 (fork at **166,873,291**) |
| Chain / block | Arbitrum |
| Vulnerable contracts | `UniProxy` `0x1F1Ca4e8236CD13032653391dB7e9544a6ad123E` + `Hypervisor` |
| Victim vault (this PoC) | USDT/USDC.e Hypervisor `0x61A7b3dae70D943C6f2eA9ba4FfD2fEcc6AF15E4` |
| Manipulated pool | Algebra USDT/USDC.e `0x3AB5DD69950a948c55D1FBFb7500BF92B4Bd4C48` |
| Attacker | EOA `0x53515361…909c` / contract `0xfd42cba8…b63e` |
| Attack tx | `0x025cf2858723369d606ee3abbc4ec01eab064a97cc9ec578bf91c6908679be75` |
| Loss | **~$6.3M total; 211.93 WETH here** |
| Bug class | Spot-price vault-share inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Gamma_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Gamma_exp" (rewrite)

5M flash → skew Algebra pool → lopsided deposit at skewed totals → unwind → **211.93 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-Gamma_exp` forks Arbitrum at block **166,873,291**:

- PoC: final WETH kept **211.93** (tx `0x025cf285…be75`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
