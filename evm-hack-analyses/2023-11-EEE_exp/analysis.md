# 2023-11 — EEE-COIN: a helper `swap_router` held a large LP position and exposed a public `swap(token, amount)` that runs `removeLiquidity → sell USDT leg for EEE and burn it to 0x…dEaD → addLiquidity` — 9 calls destroy EEE supply and inflate the pair price; flash 750,000 USDT, pull 52M EEE, dump 40.8M for 188,300 USDT: +22,814 USDT

**Incident summary:** **`EEECOIN`** (`0x297f3996Ce5C2Dcd033c77098ca9e1acc3c3C3Ee`, Solidity v0.8.14, opt 1) is a fee-on-transfer token (5% buy / 5% sell, lines 634-635) wired to **two routers/pairs** — the public PancakeSwap router `0x10ED43C7…` and a second `0x8D3814cfF3D544e6294237949D64Af6362a64450` (lines 642-646). A helper `swap_router` `0x5002F2D9…` held a large LP position in the EEE/USDT pair (`0x0506e571ABa3dD4C9d71bEd479A4e6d40d95C833`) and exposed a **public `swap(token, amount)`** that per call executes a **`removeLiquidity` → sell the USDT leg for EEE and burn it to `0x…dEaD` → `addLiquidity`** cycle — shrinking the pair's reserves while permanently destroying EEE supply, inflating the marginal EEE price.

Attack (BSC, block **33,940,983**, **30 November 2023** (block ts 1701335952), tx `0x7312d9f9c13fc69f00f58e92a112a3e7f036ced7e65f7e0fa67382488d5557dc`; attacker EOA `0xb06d402705ad5156b42e4279903cbd7771cf59c9`, contract `0x9a16b5375e79e409a8bfdb17cfe568e533c2d7c5`):
1. takes a **750,000 USDT flash swap** from the deep WBNB/USDT pair and dumps it into the thin EEE/USDT pair, pulling **52,000,000 EEE** out;
2. feeds the borrowed EEE into `swap_router.swap(...)` **9 times** (3,000,000 + 8× 800,000 EEE) — each burns millions of EEE and rebalances the pool, pushing the price and the USDT reserve into a configuration where a dump extracts nearly all of it;
3. transfers its remaining **40,800,000 EEE** directly into the pair and calls `pair.swap` to pull **188,300 USDT**;
4. repays **751,950 USDT** → net **+22,814 USDT** (22,840.94 end − 26.51 start).

**Loss: ~$22,814 USDT.** Bug class: **unprotected price-oracle pool manipulation through a fee-on-transfer + LP-rebalancing router that burns token supply; no slippage/reserve defence on the pair**.

| Field | Value |
|---|---|
| Date | Nov 30, 2023 (block **33,940,983**) |
| Chain / block | BSC |
| Vulnerable contract | `EEECOIN` `0x297f3996Ce5C2Dcd033c77098ca9e1acc3c3C3Ee` (v0.8.14, opt 1) |
| Manipulated pool | EEE/USDT pair `0x0506e571ABa3dD4C9d71bEd479A4e6d40d95C833` |
| Helper router | `swap_router` `0x5002F2D9…` |
| Attacker | EOA `0xb06d4027…59c9` / contract `0x9a16b537…d7c5` |
| Attack tx | `0x7312d9f9c13fc69f00f58e92a112a3e7f036ced7e65f7e0fa67382488d5557dc` |
| Loss | **+22,814 USDT** |
| Bug class | Public `swap_router.swap` burn-rebalance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *EEE_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EEE_exp" (rewrite)

750K USDT flash → 52M EEE → 9× `swap_router.swap` burn/rebalance → dump 40.8M → 188,300 USDT → **+22,814 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-EEE_exp` forks BSC at block **33,940,983**:

- PoC: end 22,840.94 − start 26.51 = **+22,814 USDT** (tx `0x7312d9f9…57dc`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage`.
