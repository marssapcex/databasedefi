# 2024-11 — RichPip (RPP) (BSC): the sell path's `_burnLpsToken(amount)` **burns `2.06 × amount` of RPP directly out of the pair and calls `pair.sync()`** (`_lpBurnRate = 206%`) — an uncompensated removal that shrinks the pool's RPP reserve by more than twice the tokens sold, pushing price up while USDT stays: flash 1.2M USDT, corner the pool's RPP via 1,450 exact-output buys, sell back in 23 slices: +9,718.11 USDT

**Incident summary:** **`RichPipToken`** (RPP, `0x7d1a69302D2A94620d5185f2d80e065454a35751`, BSC, Solidity v0.8.27, optimizer 1000) is an OZ `ERC20Burnable` + `Ownable` deflationary token paired against BSC-USD on PancakeSwap-V2 (`0x7F42d51DB070454251c2B0B6922128BB2cf768E9`): buyFee 6%, sellFee 12%, transferFee 6% (half burned, rest to feeReceiver; contracts_RichPipToken.sol:26-30), per-tx limits of 100,000 RPP. Its sell path runs **`_burnLpsToken(amount)`**, which **burns `2.06 × amount` of RPP directly out of the AMM pair's balance and then calls `pair.sync()`** (178-186 → 338-347) — with `_lpBurnRate = 206%` (line 44). That is an *uncompensated* removal of one side of the reserves: RPP is deleted from the pair with **no matching USDT outflow**, then `sync()` forces the pair to accept the smaller balance as its reserve. Every sell therefore shrinks the pool's RPP reserve by far more than the tokens sold, pushing RPP's price up while USDT stays in the pool, so the reserve collapses geometrically.

Attack (BSC, block **43,752,882**, **~Nov 5, 2024**, tx `0x76c39537374e7fa7f206ed3c99aa6b14ccf1d2dadaabe6139164cc37966e40bd`; attacker EOA `0x709b30b69176a3ccc8ef3bb37219267ee2f5b112`, contract `0xfebfe8fbe1cbe2fbdcfb8d37331f2c8afd2a4b45`):
1. **flash-borrows 1.2M USDT** and **corners** the pool's RPP with 1,450 fixed-output buys (`swapTokensForExactTokens`), draining pool RPP 146.85M → 1.85M and accumulating **136.3M RPP**;
2. **sells RPP back in a loop**: each sell triggers `_burnLpsToken` burning 2.06× the sold amount from the pair and `sync()`ing — the pool's RPP reserve keeps crashing while the USDT paid in during the corner phase stays locked;
3. after 23 sells the pool's USDT has flowed almost entirely back (38,891 → 1,210,318 USDT held);
4. repays the flash loan (1.2M + 600 USDT); net **+9,718.11 USDT** in-fork (total incident ≈$14.1K).

**Loss: ~$14.1K total (+9,718.11 USDT PoC).** Bug class: **broken AMM invariant via a sell-triggered, un-compensated reserve burn (`_burn(pair)` + `sync()`)**.

| Field | Value |
|---|---|
| Date | ~Nov 5, 2024 (block **43,752,882**) |
| Chain / block | BSC |
| Vulnerable contract | `RichPipToken` `0x7d1a69302D2A94620d5185f2d80e065454a35751` (v0.8.27) |
| Victim pool | RPP/USDT pair `0x7F42d51DB070454251c2B0B6922128BB2cf768E9` |
| Attacker | EOA `0x709b30b6…b112` / contract `0xfebfe8fb…4b45` |
| Attack tx | `0x76c39537374e7fa7f206ed3c99aa6b14ccf1d2dadaabe6139164cc37966e40bd` |
| Loss | **+9,718.11 USDT (≈$14.1K total)** |
| Bug class | 206% burn-from-pair + `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RPP_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RPP_exp" (rewrite)

Corner RPP with 1,450 exact-out buys → sell in 23 slices, each burning 2.06× from pair + sync → +9,718 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-RPP_exp` forks BSC at block **43,752,882**:

- PoC: pool RPP 146.85M → 1.85M; 23 sells; `balanceLog` +9,718.11 USDT (tx `0x76c39537…40bd`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/slippage`.
