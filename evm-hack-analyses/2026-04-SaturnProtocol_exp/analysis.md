# 2026-04 — SaturnProtocol: Saturn Protocol (sUSDat) — Withdrawal Freeze via strcBalance/vestingAmount Desync + 33% PROCESSOR Extraction

**Incident summary:** StakedUSDat tracks two pieces of accounting that must stay coupled but are updated by different functions: - strcBalance — the vault's internal count of STRC (the yield-bearing reserve asset). - vestingAmount / getUnvestedAmount() — how much of a recently-distributed reward has not yet linearly vested. The vault assumes the invariant strcBalance ≥ getUnvestedAmount() everywhere it computes the "vested" portion: SAT-001 — Withdrawal Freeze. burnQueuedShares() (:559-563) decrements strcBalance when the withdrawal queue settles redemptions, but it never touches vestingAmount. So the routine sequence *(1) distribute rewards → (2) the queue settles a redemption batch* can leave strcBalance < getUnvestedAmount(). The very next call to totalAssets(), convertFromStrc(), or any function reading vested assets does strcBalance - getUnvestedAmount() and reverts with Solidity-0.8 panic 0x11 (arithmetic underflow). Because totalAssets() underflows, the entire ERC-4626 view layer and all conversions are frozen until the reward fully vests (vestingPeriod, currently 3 days on-chain) — and re-distribu

**Loss: ~$35.7M TVL (DeFiLlama, 2026-04-14); totalAssets() ≈ $96.4M at fork block. SAT-001 freezes 100% of withdrawals/conversions for up to vestingPeriod; SAT-002 lets the PROCESSOR siphon up to 33.33% per convertFromUsdat call.** Bug class: **vuln/arithmetic/underflow · vuln/logic/state-update · vuln/dos/frozen-funds · vuln/logic/fee-calculation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 25,322,900 (≈ 2026-06-15) / disclosed 2026-04-14 |
| Chain / block | Ethereum mainnet / fork block 25,322,900 (≈ 2026-06-15) / disclosed 2026-04-14 |
| Vulnerable contract | StakedUSDat (impl) — 0x2005e0ca201a37694125ff267ae57872bea0a0ce |
| Victim / pool | 0x23238f20b894f29041f48D88eE91131C395Aaa71 (6 decimals) |
| Attack tx | None — vulnerability disclosure (unpatched). No malicious tx exists. |
| Loss | ~$35.7M TVL (DeFiLlama, 2026-04-14); totalAssets() ≈ $96.4M at fork block. SAT-001 freezes 100% of withdrawals/conversions for up to vestingPeriod; SAT-002 lets the PROCESSOR siphon up to 33.33% per convertFromUsdat call. |
| Bug class | vuln/arithmetic/underflow · vuln/logic/state-update · vuln/dos/frozen-funds · vuln/logic/fee-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-SaturnProtocol_exp/SaturnProtocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-SaturnProtocol_exp" (rewrite)

StakedUSDat tracks two pieces of accounting that must stay coupled but are updated by different functions: - strcBalance — the vault's internal count of STRC (the yield-bearing reserve asset). - vestingAmount / getUnvestedAmount() — how much of a recently-distributed reward has not yet linearly vested. The vault assumes the invariant strcBalance ≥ getUnvestedAmount() everywhere it computes the "vested" portion: SAT-001 — Withdrawal Freeze. burnQueuedShares() (:559-563) decrements strcBalance when the withdrawal queue settles redemptions, but it never touches vestingAmount. So the routine sequence *(1) distribute rewards → (2) the queue settles a redemption batch* can leave strcBalance < getUnvestedAmount(). The very next call to totalAssets(), convertFromStrc(), or any function reading vested assets does strcBalance - getUnvestedAmount() and reverts with Solidity-0.8 panic 0x11 (arithmetic underflow). Because totalAssets() underflows, the entire ERC-4626 view layer and all conversions are frozen until the reward fully vests (vestingPeriod, currently 3 days on-chain) — and re-distribu

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-SaturnProtocol_exp`: loss ~$35.7M TVL (DeFiLlama, 2026-04-14); totalAssets() ≈ $96.4M at fork block. SAT-001 freezes 100% of withdrawals/conversions for up to vestingPeriod; SAT-002 lets the PROCESSOR siphon up to 33.33% per convertFromUsdat call.; date Ethereum mainnet / fork block 25,322,900 (≈ 2026-06-15) / disclosed 2026-04-14.
- Registry classes: `vuln/arithmetic/underflow · vuln/logic/state-update · vuln/dos/frozen-funds · vuln/logic/fee-calculation`.
