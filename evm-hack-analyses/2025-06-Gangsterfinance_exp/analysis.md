# 2025-06 — Gangster Finance "OG Vault" (BSC): `distribute()` drains `dripPoolBalance` using **`(now − lastPayout)` with no cap**, stale for ~302 days (~26.1M s), and the permissionless `donate()` does not exclude the donor — `donate(1 BTCB)` + `depositTo(self, tiny)` releases the entire drip pool to the attacker: +0.1558 BTCB (~$16.5K)

**Incident summary:** `TokenVault` ("OG Vaults", `0xe968D2E4ADc89609773571301aBeC3399D163c3b`, BSC, Solidity v0.5.17, optimizer off) is a "stake-and-drip" dividend vault: depositing BTCB mints internal shares (`balanceOf_`, 10% `divsFee`), fees feed a **drip pool** (`dripPoolBalance`), and `distribute()` (:499-507) releases `profit = share × ... × (now − lastPayout)` at 3% per day prorated by elapsed seconds into `profitPerShare_` (scaled by `magnitude = 2^64`). **The vault had been idle ~302 days** (`lastPayout = 1724317950` vs attack block ts `1750418375`, gap **26,100,425 s**), and **there is no cap on `(now − lastPayout)`** — so the next interaction releases essentially the whole `dripPoolBalance` in one tx. The permissionless `donate()` (:250-261) lets anyone top up `dripPoolBalance`, and **the donor is not excluded from the distribution of their own donation** — broken reward accounting / stale time-elapsed drip + flash-loan.

Attack (BSC, block **51,782,713**, **June 2025**, tx `0xf34e59e4fe2c9b454d2b73a1a3f3aaf07d484a0c71ff8278b1c068cdedc4b64d`; attacker EOA `0xc49f2938327aa2cdc3f2f89ed17b54b3671f05de`, contract `0x982769c5e5dd77f8308e3cd6eec37da9d8237dc6`; Pancake pair `0x0b32Ea94DA1F6679b11686eAD47AA4C6bF38cd59`):
1. flash-borrows **1.02 BTCB**;
2. `donate(1.0 BTCB)` — inflates `dripPoolBalance` to 1.0 BTCB;
3. `depositTo(self, 0.01572 BTCB)` — the `distribute()` it triggers, with the 302-day stale `lastPayout`, dumps the **entire 1.0+ BTCB drip pool** into `profitPerShare_`, almost all to the attacker;
4. `resolve(...)` + `harvest()` → receives **1.174 BTCB** for 1.0157 put in;
5. repays **1.022652 BTCB** → net **+0.155794 BTCB (~$16.5K)** from honest stakers' BTCB.

**Loss: ~0.1558 BTCB (~$16.5K).** Bug class: **broken reward accounting — unbounded time-elapsed drip release with a stale `lastPayout`, combined with a permissionless `donate()` the donor can immediately reclaim via `harvest()`**.

| Field | Value |
|---|---|
| Date | June 2025 (block **51,782,713**) |
| Chain / block | BSC |
| Vulnerable contract | `TokenVault` ("OG Vaults") `0xe968D2E4ADc89609773571301aBeC3399D163c3b` (v0.5.17) |
| Flash source | Pancake pair `0x0b32Ea94DA1F6679b11686eAD47AA4C6bF38cd59` (1.02 BTCB) |
| Attacker | EOA `0xc49f2938…05de` / contract `0x982769c5…7dc6` |
| Attack tx | `0xf34e59e4fe2c9b454d2b73a1a3f3aaf07d484a0c71ff8278b1c068cdedc4b64d` |
| Loss | **+0.155794 BTCB (~$16.5K)** |
| Bug class | 302-day stale drip + self-donate |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-Gangsterfinance_exp/Gangsterfinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Gangsterfinance_exp" (rewrite)

Flash 1.02 BTCB → `donate(1.0)` → `depositTo(0.01572)` with 302-day stale `lastPayout` releases whole drip → `harvest()` 1.174 → repay → +0.1558 BTCB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-Gangsterfinance_exp` forks BSC at block **51,782,713**:

- PoC: idle gap 26,100,425 s (~302 days); **+0.155794 BTCB** (tx `0xf34e59e4…b64d`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/oracle/stale-price · vuln/governance/flash-loan-attack`.
