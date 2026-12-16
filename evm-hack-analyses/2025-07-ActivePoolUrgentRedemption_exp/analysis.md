# 2025-07 — Liquity V2 sUSDe branch (ETH): shut down branch's `urgentRedemption` pays a **2% collateral bonus on top of par and skips the ICR≥100% floor** — flash-borrow USDT → BOLD via Curve, burn through `urgentRedemption` against the sorted lowest-ICR troves: 1.0385 ETH

**Incident summary:** Liquity V2's sUSDe branch (`TroveManager` `0x9dc845b500853F17E238C36Ba120400dBEa1D02A`, Ethereum) was shut down in an emergency via `BorrowerOperations` → `TroveManager.shutdown()`, which sets `shutdownTime` and flips the ActivePool shutdown flag. A shut-down branch opens the public **`urgentRedemption(BOLD, troveIds[], minColl…)`**, intended to encourage fast unwinding. **The flaw is in the shutdown-mode accounting: the urgent redemption bonus is `URGENT_REDEMPTION_BONUS = 2%` paid unconditionally per-trove on top of par, and the normal ICR≥100% floor is skipped** — BOLD turns into a claim on collateral above face value (incorrect state transition / missing auth on a permissionless emergency path / slippage / price-calculation).

Attack (Ethereum mainnet, block **22,834,887**, **2025-07-03**, tx `0xc8ac54bdab9a2ce670a6ac2540e07dc88b5eeb7e0306e86d1d66f584428b3e0d`; attacker EOA `0xc8d64BB25b489ba3Fb33f1f81505e8938685c248`, contract `0xe2bE83aa486F7a921849ff71DCE9B9c18A4B5db2`):
1. flash-borrows **108,500 USDT** from Morpho; routes USDT → BOLD via two Curve pools;
2. burns the BOLD through `urgentRedemption` against the lowest-ICR troves, receiving collateral with the +2% bonus;
3. per on-chain transaction: **1.0385 ETH (~$2,696.49)**.

**Loss: ~$2,696.49 (1.0385 ETH).** Bug class: **shut-down branch exposes a permissionless `urgentRedemption` that pays a 2% collateral bonus on top of par and skips the ICR≥100% floor**.

| Field | Value |
|---|---|
| Date | 2025-07-03 (block **22,834,887**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `TroveManager` (sUSDe branch) `0x9dc845b500853F17E238C36Ba120400dBEa1D02A` (solc 0.8.24) |
| Attacker | EOA `0xc8d64BB2…c248` / contract `0xe2bE83aa…5db2` |
| Attack tx | `0xc8ac54bdab9a2ce670a6ac2540e07dc88b5eeb7e0306e86d1d66f584428b3e0d` |
| Loss | **1.0385 ETH (~$2,696.49)** |
| Bug class | Urgent redemption bonus without ICR floor |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-ActivePoolUrgentRedemption_exp/ActivePoolUrgentRedemption_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ActivePoolUrgentRedemption_exp" (rewrite)

Flash 108,500 USDT → BOLD via Curve → `urgentRedemption` at +2% bonus → 1.0385 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-ActivePoolUrgentRedemption_exp` forks Ethereum at block **22,834,887**:

- PoC: **1.0385 ETH (~$2,696.49)** per tx (tx `0xc8ac54bd…3b0d`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/access-control/missing-auth · vuln/defi/slippage · vuln/oracle/price-calculation`.
