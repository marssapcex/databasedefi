# 2023-01 — TomInu (TINU): `deliver()` shrinks `_rTotal` so the pair's reported TINU balloons 316.87 → 2,050.64 → 11,191,855 — `skim()` the 1,733.77 excess, `deliver()` the excess again, then `swap` the entire 126.98 WETH reserve out; +22.13 WETH

**Incident summary:** **`TomInu`** (`0x2d0E64B6bF13660a4c0De42a0B88144a7C10991F`, Solidity v0.6.12+commit.27d51765, optimizer 10,000 runs) is a "reflective" RFI-style ERC20: a real total `_tTotal = 1,733,820 TINU` (9 decimals) and a reflection total `_rTotal = MAX − (MAX % _tTotal)`; `balanceOf = tokenFromReflection(_rOwned) = _rOwned / rate`, `rate = _rTotal / _tTotal`. The public **`deliver(tAmount)`** debits `_rOwned[sender]`, shrinks `_rTotal`, and bumps `_tFeeTotal` — it moves no `_tOwned`, touches no recipient, emits no `Transfer`; the effect is that the pair's reported balance inflates while its real token count does not.

Attack (Ethereum mainnet, block **16,489,408**, Jan 2023, tx `0x6200bf5c43c214caa1177c3676293442059b4f39eb5dbae6cfd4e6ad16305668`; attacker EOA `0x14d8ada7a0ba91f59dc0cb97c8f44f1d177c2195`, contract `0xdb2d869ac23715af204093e933f5eb57f2dc12a9`):
1. flash-borrows **104.85 WETH** from Balancer Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8` (zero fee);
2. swaps it → **1,465.9 TINU**; pair reserves drop to **316.87 TINU / 126.99 WETH**;
3. **`deliver(1,465.9 TINU)`** — the pair's reported `balanceOf` jumps 316.87 → **2,050.64 TINU**;
4. **`pair.skim(attacker)`** — sends the excess **1,733.77 TINU** to the attacker;
5. **`deliver(1,733.77 TINU)`** again — the pair's reported balance balloons to **11,191,855 TINU**;
6. calls **`pair.swap(0, 126.98 WETH, attacker, "")`** directly — the invariant `balance0Adjusted * balance1Adjusted >= k` passes because the inflated `balance0` is enormous; drains essentially all the WETH (pair left with 0.01 WETH);
7. repays the 104.85 WETH flash loan, keeps **22.134561 WETH** (`22,134,561,461,014,981,232` wei).

**Loss: ~22 WETH (attacker's net; pair WETH drained 126.984561).** Bug class: **reflective / fee-on-transfer token in a vanilla Uniswap-V2 pair — `deliver()` deflates the reflection rate so the pair's `balanceOf()` diverges from its stored reserves, enabling `skim()` + a direct `swap()` to drain WETH**.

| Field | Value |
|---|---|
| Date | Jan 2023 (block **16,489,408**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `TomInu` `0x2d0E64B6bF13660a4c0De42a0B88144a7C10991F` (v0.6.12, opt 10,000) |
| Victim pool | TINU/WETH pair `0xb835752Feb00c278484c464b697e03b03C53E11B` |
| Attacker EOA | `0x14d8ada7a0ba91f59dc0cb97c8f44f1d177c2195` |
| Attacker contract | `0xdb2d869ac23715af204093e933f5eb57f2dc12a9` |
| Flash source | Balancer Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8` (104.85 WETH) |
| Attack tx | `0x6200bf5c43c214caa1177c3676293442059b4f39eb5dbae6cfd4e6ad16305668` |
| Loss | **+22.134561 WETH** (pair drained 126.984561 WETH) |
| Bug class | Reflection `deliver()` inflates pair balance → `skim()` + direct `swap` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TINU_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TINU_exp" (rewrite)

`TomInu` keeps a real supply `_tTotal = 1,733,820 TINU` and a reflection supply `_rTotal`; `balanceOf = _rOwned / (_rTotal/_tTotal)`. Public `deliver()` debits caller's reflections and shrinks `_rTotal` without moving tokens.

1. Flash-borrow 104.85 WETH (Balancer).
2. Buy 1,465.9 TINU; reserves 316.87 TINU / 126.99 WETH.
3. `deliver(1,465.9)` → pair reported 2,050.64 TINU; `skim()` 1,733.77 TINU.
4. `deliver(1,733.77)` → reported 11,191,855 TINU.
5. `pair.swap(0, 126.98 WETH)` passes the invariant check; repay; **+22.134561 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-TINU_exp` forks Ethereum at block **16,489,408**:

- PoC: Balancer 104.85 WETH → 1,465.9 TINU → `deliver` → `skim` 1,733.77 TINU → `deliver` → reported 11.19M TINU → `swap` 126.98 WETH out → **+22.134561 WETH** (tx `0x6200bf5c…5668`).
- Registry notes: TomInu v0.6.12 opt 10,000; classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition`.
