# 2023-11 — MEV-bot router `0x05f0…`: its `0xf6ebebbb(amount, minOut, tokenIn, tokenOut, pool, …)` helper swaps the **router's own inventory** on a caller-chosen Curve pool with **no access control and Curve `min_dy = 0`** — force it to dump 610k USDC → USDT → 603.5 WETH, then sandwich its 1,089 WETH → 568 WBTC swap: +819.63 WETH

**Incident summary:** An unverified MEV/arbitrage **bot router** (`0x05f016765c6C601fd05a10dBa1AbE21a04F924A5`) held a working inventory of USDC, USDT, WBTC and WETH. It exposes helper selector **`0xf6ebebbb(uint256 amount, uint256 minOut, address tokenIn, address tokenOut, address pool, …)`** — public, with **no access control** (anyone can make the router move its own funds) and **no slippage protection**: it calls Curve `exchange(i, j, dx, min_dy)` with **`min_dy = 0`**, so the router accepts any output. It touches Curve 3pool (`0xbEbc44782C7dB0a1A60Cb6fe97d0b483032FF1C7`, USDC/USDT) and Curve tricrypto (`0xD51a44d3FaE010294C616388b506AcdA1bfAAE46`, USDT/WBTC/WETH).

Attack (Ethereum mainnet, fork at **18,523,343**, Nov 2023, tx `0xbc08860cd0a08289c41033bdc84b2bb2b0c54a51ceae59620ed9904384287a38`; attacker EOA `0x46d9b3dfbc163465ca9e306487cba60bc438f5a2`, contract `0xeadf72fd4733665854c76926f4473389ff1b78b1`; Aave V3 flash of 27,255 WETH, 0.05% premium = 13.6275 WETH):
1. **Part A — direct inventory liquidation:** forces the router to dump **610,000 USDC → USDT** (3pool), then **1,194,647 USDT → 603.5 WETH** and **~10 WBTC → 176.98 WETH** (tricrypto);
2. **Part B — sandwich the router's WETH→WBTC swap:** fronts by swapping the 27,255 flash WETH → 47,603 WBTC (WETH cheap / WBTC dear), forces the router (via `0xf6ebebbb`) to swap its **~1,089 WETH → only 568 WBTC** at that skewed price, then back-runs 47,603 WBTC → **28,088.26 WETH**;
3. repays 27,268.6275 WETH → keeps **+819.632589557071070923 WETH** (~$2M marked in the PoC header).

**Loss: ~$2,000,000 (PoC header); net +819.63 WETH this tx.** Bug class: **missing access control + missing slippage (`min_dy=0`) on a privileged swap helper → forced-swap value extraction via sandwich**.

| Field | Value |
|---|---|
| Date | Nov 2023 (fork at **18,523,343**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MEV-bot router `0x05f016765c6C601fd05a10dBa1AbE21a04F924A5` — `0xf6ebebbb` |
| Pools touched | Curve 3pool `0xbEbc4478…F1C7`; tricrypto `0xD51a44d3…AE46` |
| Flash-loan source | Aave V3 `0x87870Bca…4fA4E2` (27,255 WETH) |
| Attacker | EOA `0x46d9b3df…f5a2` / contract `0xeadf72fd…78b1` |
| Attack tx | `0xbc08860cd0a08289c41033bdc84b2bb2b0c54a51ceae59620ed9904384287a38` |
| Loss | **~$2M; +819.63 WETH net** |
| Bug class | Public `f6ebebbb` swap with `min_dy = 0` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *bot_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "bot_exp" (rewrite)

Force router swaps → sandwich its 1,089 WETH → 568 WBTC at min_dy=0 → **+819.6326 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-bot_exp` forks Ethereum at block **18,523,343**:

- PoC: 610k USDC + 1,194,647 USDT + ~10 WBTC forced; 27,255 WETH flash; net **+819.632589557071070923 WETH** (tx `0xbc08860c…7a38`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/slippage`.
