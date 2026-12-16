# 2023-09 — FireBird Finance: the protocol fee is a raw swap-volume counter (`collectedFee0/1`) converted to freshly-minted LP by permissionless `collectFeeFromProtocol()` — wash-trade flash-loaned 226,000 WMATIC to balloon the counter, mint ~5,200–5,800 FLP of "fee", burn it for real reserves and buy back the reserve's slippage-free WMATIC dump: +3,197.67 WMATIC per tx

**Incident summary:** **`FireBirdPair`** (WMATIC/HOPE FLP `0x5E9cd0861F927ADEccfEB2C0124879b277Dd66aC`, Solidity v0.5.16, opt 999999; WMATIC/USDC FLP `0xCe2cB67b11ec0399E39AF20433927424f9033233`) accrues its protocol fee as a running counter `collectedFee0/collectedFee1` accumulated **inside every `swap()`** (lines 536-545). On liquidity add/remove, `_mintFee()` converts collected fees into freshly-minted LP sent to the factory's `feeTo` via the external `formula.mintLiquidityFee(...)` (447-463). `feeTo` is the **`FirebirdReserveFund`** proxy (`0x5D53C9F5017198333C625840306D7544516618e4`, impl `0xd0122426…1211`, v0.6.12), which exposes a **permissionless `collectFeeFromProtocol()`** that triggers a pool `burn()` (running `_mintFee()`), and immediately redeems the LP into real WMATIC + HOPE reserves — plus a permissionless `sellTokensToUsdc()` that market-sells harvested WMATIC with **no slippage protection**.

Attack (Polygon, fork at **48,149,137**, tx in 48,149,138, September 2023, tx `0x96d80c609f7a39b45f2bb581c6ba23402c20c2b6cd528317692c31b8d3948328`; attacker EOA `0x8e83cd1bad00cf933b86214aaaab4db56abf68aa`, contract `0x22b1a115b16395e5ebd50f4f82aef3a159e1c6d1`):
1. wash-trades a flash-loaned **226,000 WMATIC** back and forth to balloon `collectedFee` to ~13,000-token scale;
2. calls `collectFeeFromProtocol()` → mints ~**5,200–5,800 FLP** of "protocol fee", burned for **~3,000+ WMATIC and ~6,500 HOPE** of genuine reserves per call;
3. repeats 9× over 3 flash-loan cycles → ~28,600 WMATIC + ~59,600 HOPE into the ReserveFund, which self-dumps WMATIC; the attacker buys it back cheaply on the thin WMATIC/USDC pair;
4. net **+3,197.67 WMATIC** this tx (part of ~8,536 MATIC campaign).

**Loss: ~3,197.67 WMATIC this tx (~8,536 MATIC campaign).** Bug class: **manipulable protocol-fee accounting → inflated fee-LP mint → permissionless reserve drain**.

| Field | Value |
|---|---|
| Date | September 2023 (fork at **48,149,137**) |
| Chain / block | Polygon |
| Vulnerable contract | `FireBirdPair` `0x5E9cd0861F927ADEccfEB2C0124879b277Dd66aC` (v0.5.16, opt 999999) |
| Co-vulnerable | `FirebirdReserveFund` proxy `0x5D53C9F5…18e4` (impl `0xd0122426…1211`, v0.6.12) |
| Attacker | EOA `0x8e83cd1b…68aa` / contract `0x22b1a115…c6d1` |
| Attack tx | `0x96d80c609f7a39b45f2bb581c6ba23402c20c2b6cd528317692c31b8d3948328` |
| Loss | **+3,197.67 WMATIC this tx** |
| Bug class | Fee-counter wash-trade inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FireBirdPair_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FireBirdPair_exp" (rewrite)

226,000 WMATIC wash-trade → `collectFeeFromProtocol()` ×9 → ~28,637 WMATIC + ~59,613 HOPE harvested → buy back → **+3,197.67 WMATIC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-FireBirdPair_exp` forks Polygon at block **48,149,137**:

- PoC: total ≈49,527 FLP / ≈28,637 WMATIC / ≈59,613 HOPE; net **+3,197.67 WMATIC** (tx `0x96d80c60…8328`).
- Registry notes: classes `vuln/defi/fee-manipulation · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
