# 2025-06 — MOMO buyback bot `0x8490…1294` (BSC): a **permissionless `5ff02eae()`** swaps the bot's **entire USD1 balance (48,758.89) into MOMO with `amountOutMinimum = 1`** — sandwich it on the thin MOMO/USD1 pool: 48,264.80 USD1

**Incident summary:** `0x8490AA884Adb08a485BC8793C17296c9E2c91294` (BSC, unverified) is a **buyback/treasury bot for MOMO** holding a pile of **USD1** (World Liberty Financial USD, `0x8d0D000E…f08B0d`) — 48,758.887 USD1 at the fork block. It exposes a public function with selector **`5ff02eae()`** which, when called, **swaps the bot's *entire* USD1 balance into MOMO with `amountOutMinimum = 1`** (zero slippage protection) and forwards the MOMO to the owner. **No access control — anyone can trigger it.** The MOMO/USD1 pool it trades against is extremely thin (**2,438.68 USD1** of liquidity on the USD1 side; PancakeSwap V3 0.01% pool `0x2C79bB8155aCbAA38D96BDB5C770D2372c509a32`, token0 MOMO `0x0B9dDfCA…774444`), so the price moves a lot. Unprotected, permissionless market operation (no slippage, no caller gate) sandwiched on a low-liquidity AMM pool.

Attack (BSC, block **51,190,821**, **June 2025**, tx `0x9191153c8523d97f3441a08fef1da5e4169d9c2983db9398364071daa33f59d1`; attacker EOA `0x7248939f65bdd23aab9eaab1bc4a4f909567486e` (PoC tx.origin `0xF514C020…2bdD18A`), contract `0xc59d50e26aee2ca34ae11f08924c0bc619728e7c`; PancakeSwap V3 USD1 flash `0xbaf9f711a39271701b837c5cC4F470d533bACf33`):
1. front-runs: buys MOMO with **9,350 USD1** (flash-loaned), pushing MOMO's price up;
2. triggers the bot via `5ff02eae()` — it dumps all 48,758.887 USD1 into the pool at the inflated MOMO price with `amountOutMinimum = 1`;
3. back-runs: sells the MOMO bought in step 1, scooping out the USD1 the bot just deposited;
4. repays the flash → net **+48,264.804 USD1 (~$48.3K)**; the bot's USD1 treasury is converted to worthless MOMO forwarded to its owner.

**Loss: ~$48.3K (48,264.80 USD1).** Bug class: **unprotected, permissionless market operation (no slippage, no caller gate) sandwiched on a low-liquidity AMM pool**.

| Field | Value |
|---|---|
| Date | June 2025 (block **51,190,821**) |
| Chain / block | BSC |
| Vulnerable contract | MOMO buyback bot `0x8490AA884Adb08a485BC8793C17296c9E2c91294` (unverified) |
| Entry point | `5ff02eae()` — permissionless, `amountOutMinimum = 1` |
| Victim pool | PancakeSwap V3 MOMO/USD1 0.01% `0x2C79bB8155aCbAA38D96BDB5C770D2372c509a32` |
| Attacker | EOA `0x7248939f…486e` / contract `0xc59d50e2…8e7c` |
| Attack tx | `0x9191153c8523d97f3441a08fef1da5e4169d9c2983db9398364071daa33f59d1` |
| Loss | **+48,264.804 USD1 (~$48.3K)** |
| Bug class | Permissionless buyback sandwich |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-unverified_8490_exp/unverified_8490_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_8490_exp" (rewrite)

Flash 9,350 USD1 → buy MOMO → call `5ff02eae()` (bot sells 48,758 USD1 with min=1) → sell MOMO → +48,264.80 USD1.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-unverified_8490_exp` forks BSC at block **51,190,821**:

- PoC: bot held 48,758.887 USD1; pool USD1 liquidity 2,438.68; **+48,264.804 USD1** (tx `0x9191153c…f59d1`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/slippage · vuln/defi/sandwich-attack`.
