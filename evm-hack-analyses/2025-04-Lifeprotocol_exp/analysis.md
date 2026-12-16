# 2025-04 — Life Protocol (BSC): `buy()` raises `currentPrice` via `handleRatio()`, but **`sell()` pays `lifeAmount × currentPrice × 90%` and never lowers it** — pump the price with 53 small buys then sell the block at 90% of the peak: 18,045 BUSD

**Incident summary:** **`LifeProtocolContract`** (`0x42e2773508e2AE8fF9434BEA599812e28449e2Cd`, BSC, Solidity v0.8.26, optimizer 200) is a standalone primary market for the in-house `LIFE` ERC20 priced in BUSD (`UsdtToken`; on BSC `0x55d3…7955` is the BSC-USD token). Not a constant-product pool — a custom curve with a mutable `currentPrice` (slot 8, initialized 1e18 at deploy, :1111; at fork 1.58349 BUSD/LIFE) and a `buyBackReserve` accumulating BUSD paid in (:1125). **Buying** charges `lifeAmount × currentPrice` then **raises** `currentPrice` in a tiny step in `handleRatio()` (:1374-1386). **Selling** pays `lifeAmount × currentPrice × 90%` (:1177-1178) but **never touches `currentPrice` at all**. Thus the buy curve is a *slowly rising ramp* while the sell curve is a flat 90%-of-current-price line pinned to the peak: buy a large block in many small steps (early buys cheap, late dear), then sell the entire block back at `90% × finalPrice` — profitable whenever `0.9 × finalPrice > averageBuyPrice` (broken price-curve invariant; asymmetric buy/sell pricing).

Attack (BSC, block **48,703,545** (fork = attack block − 1), **April 2025**, tx `0x487fb71e3d2574e747c67a45971ec3966d275d0069d4f9da6d43901401f8f3c0`; attacker EOA `0x3026C464d3Bd6Ef0CeD0D49e80f171b58176Ce32`, contract `0xF6Cee497DFE95A04FAa26F3138F9244a4d92f942`; DODO DPP flash `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476`, 110,000 BUSD, 0 fee):
1. 53 × `buy(1000 LIFE)` pumps `currentPrice` 1.58349 → **2.68317 BUSD/LIFE** at a total cost of **109,967.85 BUSD** (average 2,074.87 per 1,000);
2. 53 × `sell(1000 LIFE)` each pays a flat **2,414.85 BUSD** (2.68317 × 0.9 × 1000) → **127,987.06 BUSD**;
3. round-trip profit ≈ **18,019 BUSD**, lifted from the protocol's pre-existing BUSD reserve; PoC nets **+18,045.77 BUSD** (original incident reported 15,114 BUSD).

**Loss: ~18,045 BUSD (reported 15,114).** Bug class: **broken price-curve invariant — asymmetric buy/sell pricing (sell price never adjusted back down after buys pump it)**.

| Field | Value |
|---|---|
| Date | April 2025 (block **48,703,545**) |
| Chain / block | BSC |
| Vulnerable contract | `LifeProtocolContract` `0x42e2773508e2AE8fF9434BEA599812e28449e2Cd` (v0.8.26) |
| Flash source | DODO DPP `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` (110,000 BUSD) |
| Attacker | EOA `0x3026C464…e32` / contract `0xF6Cee497…f942` |
| Attack tx | `0x487fb71e3d2574e747c67a45971ec3966d275d0069d4f9da6d43901401f8f3c0` |
| Loss | **+18,045.75 BUSD** |
| Bug class | Asymmetric bonding curve |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-Lifeprotocol_exp/Lifeprotocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Lifeprotocol_exp" (rewrite)

53 buys pump price to 2.683 → 53 sells at 90% of peak → +18,045 BUSD from reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-Lifeprotocol_exp` forks BSC at block **48,703,544**:

- PoC: 109,967.85 in vs 127,987.06 out; **+18,045.75 BUSD** (tx `0x487fb71e…f3c0`).
- Registry notes: classes `vuln/logic/price-calculation · vuln/logic/incorrect-state-transition`.
