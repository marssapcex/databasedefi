# 2025-08 — EverValueCoin OrderBookFactory (Arbitrum): `partiallyFillOrder` settles instantly at the **resting order's stored price** with no oracle, no slippage band, no sanity check — match the protocol's own stale 100,000 EVA sell order at 14746 vs the live Uniswap price ~0.0001673 WBTC/EVA: 1.19331 WBTC

**Incident summary:** `OrderBookFactory` (`0x03339ECAE41bc162DAcAe5c2A275C8f64D6c80A0`, Arbitrum, Solidity 0.8.26, logic in `PairLib`) is a custom on-chain CLOB (audited Hacken late 2024): each pair has a base/quote token, fee, and buy/sell order books backed by a Red-Black tree. When a new order matches a resting order, it settles **instantly and atomically at the resting order's stored `price`** — **no slippage protection, no oracle, no sanity check** that it's near market (`partiallyFillOrder`, src_PairLib.sol:358-433). At the attack block the EVA/WBTC pair held one resting **sell** order: **100,000 EVA** at `price = 14746` (≈0.0001475 WBTC/EVA) from the maker = the protocol's own `owner()`/`feeAddress` `0xc2833B015A3D832E30789572EaAc256C11979dC2`, while Uniswap V3 EVA/WBTC was paying ≈**0.0001673 WBTC/EVA** — stale by ~12% (oracle stale-price / missing validation / slippage).

Attack (Arbitrum One, block **373,990,723**, **2025-08-30 20:42:24 UTC**, tx `0xb13b2ab202cb902b8986cbd430d7227bf3ddca831b79786af145ccb5f00fcf3f`; attacker EOA `0xaa06fde501a82ce1c0365273684247a736885daf`, contract `0x2fad746cfaaf68aa098f704fb6537b0a05786df8`; Morpho Blue 12 WBTC flash):
1. flash-loans **12 WBTC** from Morpho Blue;
2. places one **buy** order for 60,000 EVA at `price = 15000` (≥14746) — the book pulls **8.8476 WBTC** and hands over 60,000 EVA, settling at the stale 14746;
3. dumps the 60,000 EVA on Uniswap V3 (pools `0x42a4755709DD1bBfe959b3DeA7200D4cB4f357D1` 1% and `0x57dF9434caB6Bc174899287fad42058DA712Ae85`) in two 30,000-EVA swaps → **10.0409 WBTC**;
4. repays; net **+1.19331 WBTC** forwarded to the EOA (header ~$100K; ≈$130K at the ~$110K WBTC price).

**Loss: 1.19331 WBTC (~$130K).** Bug class: **stale-price / un-oracled order matching — instant settlement at a mispriced resting order, arbitraged against the live AMM**.

| Field | Value |
|---|---|
| Date | 2025-08-30 (block **373,990,723**) |
| Chain / block | Arbitrum One |
| Vulnerable contract | `OrderBookFactory` `0x03339ECAE41bc162DAcAe5c2A275C8f64D6c80A0` (0.8.26) |
| Victim/maker | `0xc2833B015A3D832E30789572EaAc256C11979dC2` (protocol owner/feeAddress, 100,000 EVA) |
| Attacker | EOA `0xaa06fde5…5daf` / contract `0x2fad746c…6df8` |
| Attack tx | `0xb13b2ab202cb902b8986cbd430d7227bf3ddca831b79786af145ccb5f00fcf3f` |
| Loss | **+1.19331 WBTC (~$130K)** |
| Bug class | Stale resting-order price |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-EverValueCoin_exp/EverValueCoin_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "EverValueCoin_exp" (rewrite)

Flash 12 WBTC → buy 60,000 EVA at stale 14746 → sell on Uni V3 at ~0.0001673 → +1.19331 WBTC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-EverValueCoin_exp` forks Arbitrum at block **373,990,723**:

- PoC: paid 8.8476 WBTC → sold for 10.0409 WBTC; **+1.19331 WBTC** (tx `0xb13b2ab2…cf3f`).
- Registry notes: classes `vuln/oracle/stale-price · vuln/oracle/missing-validation · vuln/defi/slippage`.
