# 2022-12 — BBOX: a plain `transfer()` triggers the fee engine to burn BBOX out of the LP pair's own balance and `sync()` — BBOX reserve collapses 5.20e12 → 2.25e11, WBNB-heavy pool pays out 38.44 WBNB

**Incident summary:** **`BBOXToken`** (`0x5DfC7f3EbBB9Cbfe89bc3FB70f750Ee229a59F8c`, Solidity v0.6.12, `ABIEncoderV2`) is a "share-dividend" deflationary token whose `_transfer` maintains a state variable **`pairAmount`** (intended to track fees to be removed from the LP pair). On **any** non-AMM transfer where `pairAmount > 0` and the pair's BBOX balance exceeds `pairAmount`, the engine: (1) **burns `pairAmount` worth of BBOX out of the LP pair's own balance** (`_tOwned[uniswapV2Pair].sub(v)`); (2) **calls `IUniswapV2Pair(uniswapV2Pair).sync()`**, forcing the pair to accept the reduced balance as its new reserve. This is an uncompensated removal of one side of the pool — BBOX disappears, no WBNB leaves, `k` collapses, the marginal BBOX price explodes. The check `pairAmount < balanceOf(pair)` fires whenever the attacker can make the pair's BBOX balance dip just below an attacker-influenced `pairAmount`, and the trigger is a plain **`transfer()`** (PoC helper `TransferBBOXHelp`, `0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f` in-trace; EOA `0xF10c6B7F4b59FD3D477c19Bbf934662854ef84be`).

Attack (BSC, block **23,106,506**, 4–5 December 2022, tx `0xac57c78881a7c00dfbac0563e21b5ae3a8e3f9d1b07198a27313722a166cc0a3`; DODO DVM `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` 3,043.12 WBNB):
1. flash-borrows 3,043 WBNB;
2. **buys BBOX** to inflate the WBNB side by ~1,300 WBNB while shrinking BBOX; the buy also seeds `pairAmount` (3% of every taxed buy/sell);
3. **transfers the bought BBOX** — tripping the burn-from-pair-and-`sync()` path and slashing the pair's BBOX reserve ~5.20e12 → ~2.25e11;
4. **sells BBOX back** into a now deeply WBNB-heavy pool, extracting ~1,338 WBNB more than the 1,300 WBNB put in; repays the loan, keeps **~38.44 WBNB**.

Victim pool: BBOX/WBNB pair `0x7a2D2Ec352Ae6d5E4b5D74918D594E2a0a80B348`. **Loss: ~38.44 WBNB (~$10.8K at the time).** Bug class: **broken AMM invariant — token engine burns its own token out of the LP pair's balance and calls `pair.sync()` (donation/burn manipulation)**.

| Field | Value |
|---|---|
| Date | 4–5 December 2022 (block **23,106,506**) |
| Chain / block | BSC |
| Vulnerable contract | `BBOXToken` `0x5DfC7f3EbBB9Cbfe89bc3FB70f750Ee229a59F8c` (v0.6.12) — `pairAmount` burn + `sync()` on any transfer |
| Victim pool | BBOX/WBNB pair `0x7a2D2Ec352Ae6d5E4b5D74918D594E2a0a80B348` |
| Attacker EOA | `0xF10c6B7F4b59FD3D477c19Bbf934662854ef84be` (PoC `ContractTest`) |
| Helper | `TransferBBOXHelp` `0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f` |
| Flash-loan source | DODO DVM `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` (3,043.12 WBNB) |
| Attack tx | `0xac57c78881a7c00dfbac0563e21b5ae3a8e3f9d1b07198a27313722a166cc0a3` |
| Loss | **~38.44 WBNB (~$10.8K)** |
| Bug class | Broken AMM invariant — burn-out-of-pair + `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BBOX_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BBOX_exp" (rewrite)

`BBOXToken` is a deflationary "share-dividend" token whose `_transfer` maintains `pairAmount` for fees to be removed from the LP pair. On **any** non-AMM transfer where `pairAmount > 0` and the pair's BBOX balance > `pairAmount`, the engine **burns `pairAmount` of BBOX out of the pair's balance** (`_tOwned[uniswapV2Pair].sub(v)`) and calls **`pair.sync()`** — accepting the reduced reserve, breaking `x·y = k` as BBOX vanishes with no WBNB leaving. The trigger is a plain `transfer()`.

1. Flash-borrow 3,043.12 WBNB from DODO.
2. Buy BBOX — inflates the WBNB side ~1,300 WBNB and seeds `pairAmount`.
3. `transfer()` the bought BBOX → burn-from-pair + `sync()` cuts BBOX reserve ~5.20e12 → ~2.25e11.
4. Sell BBOX into the WBNB-heavy pool → ~1,338 WBNB out; repay; **+38.44 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-BBOX_exp` forks BSC at block **23,106,506**:

- PoC: DODO DVM 3,043.12 WBNB → buy BBOX (1,300 WBNB) → `TransferBBOXHelp.transferBBOX()` triggers burn + `sync()` → sell → **+38.44 WBNB** (tx `0xac57c788…60a3`).
- Registry notes: Solidity v0.6.12 `ABIEncoderV2`; bug class "broken AMM invariant — token engine burns its own token out of the LP pair's balance and calls `pair.sync()`".
