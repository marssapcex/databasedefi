# 2022-10 — VTF (Victor the Fortune): permissionless `updateUserBalance()` realizes "1% per day, held ≥100 VTF" — hop the same balance through 400 fresh helpers to compound 1.02^400 ≈ 2,800× and take 58,419 USDT out of the pool

**Incident summary:** **VTF ("Victor the Fortune")** `0xc6548caF18e20F88cC437a52B6D388b0D54d830D` (Solidity v0.8.7, optimizer 1 run) is a deflationary game token with a "hold-to-earn" feature: any address holding **≥ 100 VTF** slowly mints **1% of its own balance per day** to itself. `balanceOf` is **virtual** — it returns the stored balance **plus** an unrealized, time-accruing bonus (`super.balanceOf(account) + getUserCanMint(account)`). Accrual is realized by the **permissionless `updateUserBalance(address _user)`**, which mints the pending amount and resets the per-user timer. Two facts turn this into a free money printer:
1. the minted tokens are **real, transferable VTF** — no cap tied to the recipient, no per-address allowance, and the global cap (`maxTotal`) is far above live supply;
2. **accrual is per-address and resets on realization**, so freshly minted VTF can be moved to a brand-new address whose timer also ticks — the gain **compounds across an unbounded number of addresses** in one transaction.

On **27 October 2022** (BSC block **22,535,101**; txs `0xeeaf7e9662a7488ea724223c5156e209b630cdc21c961b85868fe45b64d9b086`, `0xc2d2d7164a9d3cfce1e1dac7dc328b350c693feb0a492a6989ceca7104eef9b7`) the attacker:
- pre-deploys **400 helper contracts** (CREATE2 salts 0..399), each calling `updateUserBalance(self)` in its constructor to start its timer; the fork is warped **2 days** forward so each has pending mint;
- inside a **100,000-USDT DODO DVM flash loan** (`0x26d0c625e5F5D6de034495fbDe1F6e9377185618`, zero-fee), swaps the USDT into VTF and hands the whole balance to helper #0;
- walks the 400-contract chain: each helper calls `updateUserBalance(self)` (minting ≈**2%** of the balance it holds — 2 days × 1%/day) then forwards its whole balance to the next; compounding 2% across ~400 hops multiplies VTF by roughly **1.02^400 ≈ 2,800×**;
- swaps the hugely inflated VTF back to USDT through the **VTF/USDT P2E pair** (`P2EFactory`; `P2ERouter` `0x7529740ECa172707D8edBCcdD2Cba3d140ACBd85`), repays the 100,000 USDT flash loan and keeps **≈ 58,419 USDT** of pool liquidity (`58,419.254304386568656998` USDT at the end of the run).

**Loss: ≈ 58,419 USDT** — the mint is paid for by the AMM pool: the attacker dumps thousands of times more VTF than they bought, draining the pool's USDT. Bug class: **inflationary accounting bug — permissionless, compounding time-based mint; reward accrual decoupled from any cap or authorization**.

| Field | Value |
|---|---|
| Date | 27 October 2022 (block **22,535,101**) |
| Chain / block | BSC |
| Vulnerable contract | `VTF` ("Victor the Fortune") `0xc6548caF18e20F88cC437a52B6D388b0D54d830D` (v0.8.7, optimizer 1 run) — permissionless `updateUserBalance()` |
| Victim pool | VTF/USDT P2E pair (`P2EFactory`), quote USDT `0x55d398326f99059fF775485246999027B3197955` |
| Swap venue | `P2ERouter` `0x7529740ECa172707D8edBCcdD2Cba3d140ACBd85` (v0.7.6) |
| Flash-loan source | DODO DVM `0x26d0c625e5F5D6de034495fbDe1F6e9377185618` (100,000 USDT, zero-fee) |
| Attacker | 400 CREATE2 helper contracts + attack contract |
| Attack txs | `0xeeaf7e9662a7488ea724223c5156e209b630cdc21c961b85868fe45b64d9b086`, `0xc2d2d7164a9d3cfce1e1dac7dc328b350c693feb0a492a6989ceca7104eef9b7` |
| Loss | **≈ 58,419 USDT** |
| Bug class | Inflationary accounting bug — permissionless compounding time-based mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *VTF_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "VTF_exp" (rewrite)

`VTF` is a deflationary game token with a "hold-to-earn" feature: any address holding ≥ 100 VTF slowly mints **1% of its own balance per day** to itself, realized by the **permissionless** `updateUserBalance(address _user)`, which mints the pending amount and resets the per-user accrual timer. Two facts turn this into a free money printer: (1) the minted tokens are real, transferable VTF — no cap tied to the recipient, no per-address allowance, and the global `maxTotal` check is far above live supply; (2) the accrual is per-address and resets on realization, so freshly minted VTF can be moved into a brand-new address whose timer also starts ticking — the gain **compounds across an unbounded number of addresses in a single transaction**.

The attacker pre-deploys **400 helper contracts** (CREATE2 salts 0..399), each calling `updateUserBalance(self)` in its constructor to start its timer; the fork is warped **2 days** forward. Inside a **100,000-USDT DODO flash loan**: swap the USDT into VTF, hand the entire balance to helper #0, then walk the 400-contract chain — each helper calls `updateUserBalance(self)` (minting ≈**2%**) and forwards its whole balance to the next: **1.02^400 ≈ 2,800×**. Swap the inflated VTF back to USDT, repay the loan, keep **≈ 58,419 USDT**.

**Background.** `VTF` is an ERC20 on BSC with a tax/anti-bot transfer pipeline and a `balanceOf` that is virtual: it returns the stored balance plus an unrealized, time-accruing bonus (`getUserCanMint(account)`).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-VTF_exp` forks BSC at block **22,535,101**:

- PoC: 400 CREATE2 helpers + 2-day warp + 100,000 USDT DODO flash loan; 400 hops of `updateUserBalance` at ~2%/hop (1.02^400 ≈ 2,800×) → sell via `P2ERouter` `0x7529…Bd85` → **58,419.254304386568656998 USDT** retained (txs `0xeeaf7e96…b086`, `0xc2d2d716…f9b7`).
- Registry notes: VTF v0.8.7 optimizer 1 run, router v0.7.6; bug class "inflationary accounting bug — permissionless, compounding time-based mint; reward accrual decoupled from any cap or authorization".
