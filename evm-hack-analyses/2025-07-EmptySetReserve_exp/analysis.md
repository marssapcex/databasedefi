# 2025-07 — Empty Set Reserve (ETH): its public `swap()` fills OTC orders at an **owner-set fixed price stored on chain** with no oracle feed, freshness check or market pegging — a left-behind COMP order priced stale far below the live COMP market: 0.4157 ETH

**Incident summary:** Empty Set Reserve (ESR, proxy `0xD05aCe63789cCb35B9cE71d01e4d632a0486Da4B`, impl `0x363aF3…`, Ethereum, verified `^0.8.x` with pre-0.8 SafeMath style) is a legacy Empty Set Dollar derivative running a small on-chain OTC "order book": each order is a struct `Order { Decimal.D256 price; uint256 amount; }` (`price` = takerAmount per makerAmount scaled 1e18; `amount = uint256(-1)` = unlimited). **Orders are filled by a public `swap()` at that fixed owner-set price — no oracle feed, no freshness check, no market-pegging.** The COMP/ESS order had been left at a stale, favorable rate (`price = 267_010_781_166_742_363_801_758`, ~0.0111 ESS worth of COMP priced away from the real COMP market) while the live COMP price had moved far above it — oracle price-manipulation / stale-price / price-calculation.

Attack (Ethereum mainnet, fork block **22,988,103**, **July 2025**, tx `0x240e9573e6c59cfe025c311c176c351bb07a86ae994aaaff58ec3f7f84dab372`; attacker EOA `0xdDEB9e72fbecCa668fFD47314565954347ade522`, contract `0x17E2c0844AE7CfE9D0B04cA923017F4892824E15`):
1. buys/stakes the order's maker token (ESS) and calls the public `swap()` to fill the stale COMP order;
2. resells the COMP at the live market price;
3. attacker ETH 0 → **0.416271181367327696 ETH**; **≈0.4157 ETH (~$1,509.78)** extracted, flash repaid.

**Loss: ~$1,509.78 (0.4157 ETH).** Bug class: **public `swap()` fills orders at an owner-set fixed price with no oracle feed, freshness check or market-pegging**.

| Field | Value |
|---|---|
| Date | July 2025 (fork block **22,988,103**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Empty Set Reserve proxy `0xD05aCe63789cCb35B9cE71d01e4d632a0486Da4B` |
| Attacker | EOA `0xdDEB9e72…e522` / contract `0x17E2c084…2E15` |
| Attack tx | `0x240e9573e6c59cfe025c311c176c351bb07a86ae994aaaff58ec3f7f84dab372` |
| Loss | **~0.4157 ETH (~$1,509.78)** |
| Bug class | Stale fixed-price OTC order |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-EmptySetReserve_exp/EmptySetReserve_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "EmptySetReserve_exp" (rewrite)

Fill stale COMP/ESS order via public `swap()` at fixed price → sell COMP at market → 0.4157 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-EmptySetReserve_exp` forks Ethereum at block **22,988,103**:

- PoC: 0 → **0.416271181367327696 ETH**, flash repaid; **≈0.4157 ETH (~$1,509.78)** (tx `0x240e9573…b372`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/stale-price · vuln/logic/price-calculation`.
