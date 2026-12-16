# 2023-12 — Channels Finance: drive `cCLP_BTCB_BUSD`'s cToken `totalSupply` to **2 wei**, then donate ~2,026 BTCB/BUSD LP tokens directly into the cToken — `getCash()` reads the MasterChef stake so the numerator explodes while the denominator stays 2 (exchange rate ≈ 2,026e21 underlying per cToken); that 1–2 wei of collateral borrows all 7 markets dry and `redeemUnderlying` returns the donation: ~$320K

**Incident summary:** Channels Finance is a Compound-v2 fork on BSC. Its market **`cCLP_BTCB_BUSD`** (`0x93790C641D029D1cBd779D87b88f67704B6A8F4C`, unverified; impl `0xBEBA905188a00b8C2FA2789E2550A3A3144b1C8f`) is backed by the PancakeSwap `BTCB/BUSD` LP token (`0xF45cd219aEF8618A92BAa7aD848364a158a24F33`), which the cToken auto-stakes in a MasterChef-style farm (`0x73feaa1eE314F8c655E354234017bE2193C9E24E`, `userInfo(365, cToken)`) — so `getCash()` reflects the farm stake. Exchange rate is `(getCash() + totalBorrows − totalReserves) / totalSupply`.

Attack (BSC, block **34,806,205**, **Dec 30, 2023**, txs `0x711cc4ceb9701d317fe9aa47187425e16dae7d5a0113f1430e891018262f8fb5` then `0x93372ce9c86a25f1477b0c3068e745b5b829d5b58025bb1ab234230d3473b776`; attacker EOA `0x20395d8e8a11cfd2541b942afdb810b7dcc64681`, contract `0x07e536F23a197F6FB76F42aD01ac2Bcdc3BF738E`; bootstrapped with PancakeSwap V3 flash loans of BTCB then BUSD; Comptroller `0xFC518333F4bC56185BDd971a911fcE03dEe4fC8c`):
1. first tx drives the cToken's **`totalSupply` down to 2 wei**;
2. second tx **donates ~2,026 BTCB/BUSD LP** directly into the cToken, inflating the exchange rate to ≈ **2,026e21 underlying per 1 cToken** — the attacker's 1–2 cTokens are "worth" ~$2M of collateral;
3. calls `borrow(getCash())` on all **7** other markets — cWBNB, cBUSD, cUSDT, cUSDC, cDAI, cETH, cBTC — sweeping 100% of their cash;
4. `redeemUnderlying(getCash − reserves − 1e9)` burns only **1 cToken** to pull back **2,026.77 LP** (trace: `Redeem(... redeemAmount: 2.026e21, redeemTokens: 1)`) — recovering the donation via the rounding bug.

**Loss: ~$320,000 across 7 markets.** Bug class: **Compound-fork cToken exchange-rate inflation via direct underlying donation (no virtual shares / no minimum first-mint)**.

| Field | Value |
|---|---|
| Date | Dec 30, 2023 (block **34,806,205**) |
| Chain / block | BSC |
| Vulnerable contract | `cCLP_BTCB_BUSD` `0x93790C64…8F4C` (impl `0xBEBA9051…1C8f`) |
| Drained markets | 7 cToken pools under Comptroller `0xFC518333…fC8c` |
| Underlying | PancakeSwap V2 BTCB/BUSD LP `0xF45cd219…4F33` |
| Attacker | EOA `0x20395d8e…4681` / contract `0x07e536F2…738E` |
| Attack txs | `0x711cc4ce…8fb5` (prep) and `0x93372ce9…b776` |
| Loss | **~$320,000** |
| Bug class | Donation exchange-rate inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ChannelsFinance_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ChannelsFinance_exp" (rewrite)

totalSupply → 2 wei → donate ~2,026 LP → rate 2,026e21/cToken → borrow 7 markets dry → 1 cToken redeems 2,026.77 LP → **~$320K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-ChannelsFinance_exp` forks BSC at block **34,806,205**:

- PoC: exchange rate ≈ 2,026e21 underlying per cToken; 7 borrows; redeem 2.026e21 for 1 cToken (txs `0x711cc4ce…8fb5`, `0x93372ce9…b776`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/arithmetic/rounding`.
