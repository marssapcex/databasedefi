# 2024-06 — UwuLend #2 (ETH): after hack #1 they froze sUSDE and set its LTV to 0 — but **left the liquidation threshold at 80%**, and a `CustomPriceGetter` hardcodes $1.04 — in Aave-v2 LTV gates *new borrows* while LT gates the *health factor*: flash 3,752 WETH as collateral, borrow 7 reserves against 60M sUSDE's phantom $62.4M "LT value", withdraw the WETH: ~$3.73M

**Incident summary:** ~13 days after the $19.3M first hack, UwuLend "patched" sUSDE pricing by (1) **freezing** the sUSDE reserve and setting its **LTV to 0** (so `availableBorrows` stays 0) and (2) replacing the manipulable Curve EMA oracle with a `FallbackOracle` routing sUSDE to a **`CustomPriceGetter`** (`0xf160abfb24fad81de393ce1b06145635cf264bb5`, Solidity 0.7.6) returning a **hardcoded `104000000` ($1.04)** (CustomPriceGetter.sol:18-20). But they **left the sUSDE liquidation threshold at 80%**. In Aave-v2 accounting, LTV gates *new borrows* while the *liquidation threshold* gates *health factor* (and therefore withdrawals): sUSDE (`0x9D39A5DE30e57443BfF2A8307A4256c8797A3497`, frozen, LTV 0, LT 80%) still counted at 80% of $1.04 for keeping a position healthy. (LendingPool proxy `0x2409aF0251DCB89EE3Dee572629291f9B087c668` / impl `0x05bfa9157e…`, Solidity 0.6.12.)

Attack (Ethereum mainnet, block **20,081,503**, **June 13, 2024**, tx `0x9235e0662e230bdfa94f56f4932fd09a95fea17e4b9b44a4f40a59449e216110`; attacker EOA `0x841ddf093f5188989fa1524e7b893de64b421f47`, contract `0x0935c185494cc9abee8890d01e67ddcc00b66f8c`):
1. holds **60,000,000 sUSDE** (pre-positioned), worth **$62.4M** at the hardcoded $1.04 — but LTV 0 yields **$0 availableBorrows**;
2. **flash-loans 3,752.39 WETH** from Morpho Blue (fee-free) and deposits it as collateral — WETH has a normal LTV, so `availableBorrows` opens up;
3. borrows the **entire liquidity** of 7 reserves against the position (~$3.73M total): uWETH, uCRV, ucrvUSD, uDAI, uUSDT, uFRAX, uLUSD;
4. **withdraws all the WETH back** — the health factor stays **13.38 > 1** because the 60M sUSDE is still counted at 80% × $1.04;
5. repays the flash loan; keeps **350.19 WETH + the other reserves ≈ $3,731,848**.

**Loss: ~$3.73M.** Bug class: **oracle/collateral-parameter misconfiguration — incoherent risk parameters (LTV 0 but liquidation threshold 80%) on an asset priced by a hardcoded owner-set value**.

| Field | Value |
|---|---|
| Date | June 13, 2024 (block **20,081,503**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | UwuLend `LendingPool` `0x2409aF0251DCB89EE3Dee572629291f9B087c668` (0.6.12) |
| Root cause | `CustomPriceGetter` `0xf160abfb24fad81de393ce1b06145635cf264bb5` (0.7.6) |
| Collateral asset | sUSDE `0x9D39A5DE30e57443BfF2A8307A4256c8797A3497` (LT 80%, frozen) |
| Attacker | EOA `0x841ddf09…1f47` / contract `0x0935c185…6f8c` |
| Attack tx | `0x9235e0662e230bdfa94f56f4932fd09a95fea17e4b9b44a4f40a59449e216110` |
| Loss | **~$3.73M (350.19 WETH + 6 reserves)** |
| Bug class | LTV/LT incoherence with hardcoded $1.04 |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UwuLend_Second_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UwuLend_Second_exp" (rewrite)

60M sUSDE at LT 80% × $1.04 keeps HF 13.38 after borrowing 7 reserves against flash WETH then withdrawing it.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-UwuLend_Second_exp` forks Ethereum at block **20,081,503**:

- PoC: HF 13.38; flash 3,752.39 WETH; total **~$3,731,848** (tx `0x9235e066…6110`).
- Registry notes: classes `vuln/oracle/wrong-feed · vuln/logic/wrong-condition`.
