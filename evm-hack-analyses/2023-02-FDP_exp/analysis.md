# 2023-02 — FDP (FireDrake): reflective `deliver()` raises the pair's reported FDP balance from ~50,070 to ~11.12M with its `reserve0` stale — a direct `pair.swap()` passes the `k` check on the inflated reading and pulls 32.497 WBNB out, +16.18 WBNB net

**Incident summary:** **`FDP`** ("FIREDRAKE PROTOCOL", `0x1954b6bd198c29c3ecF2D6F6bc70A4D41eA1CC07`, Solidity v0.6.12, optimizer disabled, 200 runs) is a reflective ("t-token / r-token") BEP20: per-address `_rOwned` and `_tOwned` ledgers, `balanceOf = _rOwned[addr] / rate`, `rate = rSupply / tSupply` (`_tTotal = 1e23` raw = 1 quadrillion FDP at 8 decimals; `_rTotal ≈ 1.15e77`). The public, permissionless **`deliver(tAmount)`** subtracts `rAmount` from the caller's `_rOwned` and shrinks `_rTotal` — raising `rate` and therefore **every other non-excluded holder's `balanceOf`**. The PancakeSwap FDP/WBNB pair `0x6db8209C3583E7Cecb01d3025c472D1eDDBE49F3` holds FDP in r-space (not excluded), so its `balanceOf(pair)` is derived from `_rOwned[pair] / rate`; `deliver()` moves no token out of the pair yet inflates its reported balance, while the pair's cached `reserve0`/`reserve1` stay at the old values — so a direct `pair.swap()` satisfies the `K` invariant against the *stale cached* reserve.

Attack (BSC, block **25,430,418**, Feb 2023, tx `0x09925028ce5d6a54801d04ff8f39e79af6c24289e84b301ddcdb6adfa51e901b`; DPP `DPPOracle` `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` 16.32 WBNB; attacker EOA `0xc726bD0e973722e17eb088b8fcfedaa931fa0293`, contract `0xe02970bd38b283c3079720c1e71001abe001bc83`):
1. **flash-borrows 16.32 WBNB** from DPP;
2. **buys FDP** through the router with the full 16.32 WBNB → receives **49,925 FDP**, thinning the pool's FDP reserve to ~50,070 FDP and loading ~32.65 WBNB;
3. calls **`FDP.deliver(28,463.16 ether)`** — the pair's FDP `balanceOf` jumps from ~50,070 to **~11.12 million FDP** (~222× inflation) while its cached `reserve0` is still ~50,070;
4. calls **`pair.swap(0, 32.497 WBNB, attacker, "")`** directly — `balance0Adjusted · balance1Adjusted ≥ reserve0 · reserve1 · 1e8` passes trivially; the pair sends **32.4967 WBNB** and re-syncs to FDP ~11.12M / 0.15 WBNB;
5. repays the 16.32 WBNB flash loan, keeping **16,176,701,609,462,839,506 wei ≈ 16.1767 WBNB** (the PoC prints "16 WBNB").

**Loss: ~16.18 WBNB drained from the FDP/WBNB pair.** Bug class: **reflective / charge-token dual-ledger `deliver()` desyncs the AMM pair's `balanceOf` from its cached reserves, breaking `x·y = k`**.

| Field | Value |
|---|---|
| Date | Feb 2023 (block **25,430,418**) |
| Chain / block | BSC |
| Vulnerable contract | FDP `0x1954b6bd198c29c3ecF2D6F6bc70A4D41eA1CC07` (v0.6.12, opt off) |
| Victim pool | FDP/WBNB pair `0x6db8209C3583E7Cecb01d3025c472D1eDDBE49F3` |
| Flash source | DPP `DPPOracle` `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` (16.32 WBNB) |
| Attacker EOA / contract | `0xc726bD0e973722e17eb088b8fcfedaa931fa0293` / `0xe02970bd38b283c3079720c1e71001abe001bc83` |
| Attack tx | `0x09925028ce5d6a54801d04ff8f39e79af6c24289e84b301ddcdb6adfa51e901b` |
| Loss | **~16.18 WBNB** |
| Bug class | Reflective `deliver()` desyncs pair `balanceOf` from cached reserves |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FDP_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FDP_exp" (rewrite)

`FDP` is RFI-style; `deliver(tAmount)` raises `rate` and inflates every non-excluded holder's `balanceOf`, including the pair's. Buying 49,925 FDP with 16.32 flash-loaned WBNB left reserves ~50,070 FDP / 32.65 WBNB; `deliver(28,463.16)` inflated the pair's reported FDP to ~11.12M. `pair.swap(0, 32.497 WBNB)` passed the invariant against the stale reserve, leaving the pool at ~11.12M FDP / 0.15 WBNB. Repay → **+16.1767 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-FDP_exp` forks BSC at block **25,430,418**:

- PoC: DPP 16.32 WBNB → buy 49,925 FDP → `deliver(28,463.16e18)` → pair FDP 50,070 → 11.12M → `swap` 32.4967 WBNB out → **16,176,701,609,462,839,506 wei** (tx `0x09925028…901b`).
- Registry notes: FDP v0.6.12 optimizer off; classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition`.
