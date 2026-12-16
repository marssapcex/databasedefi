# 2024-01 — Freedom (FREE/FREEB): `FREEB.buyToken(listingId, expectedPaymentAmount)` is **permissionless and caller-priced** — `buyToken(FREEB.balance, 5e18)` makes the treasury spend its entire 136.94 BNB on FREE with a 5-FREE floor; flash 500 WBNB to pump FREE/WBNB 17,351 FREE/296.87 WBNB → 6,474/796.87, trigger the buy, dump: +74.15 WBNB

**Incident summary:** **`FREEB`** (`0xAE3ADa8787245977832c6DaB2d4474D3943527Ab`, proxy, impl `0x8afEbC3244769a21504D73E94A…`, Solidity v0.8.x) is the "market-cap management" sidekick of **`FreeDom` (FREE)** (`0x8A43Eb772416f934DE3DF8F9Af627359632CB53F`, v0.8.19, opt 1/200 — a fee-on-transfer token with `_beforeTokenTransfer → trigger(t)` auto-liquidity/auto-sell and `_afterTokenTransfer → takeFee`, contracts_FREE.sol:258-390, MktCap.trigger 223-253). `FREEB` holds BNB in its own treasury and exposes a **permissionless `buyToken(uint256 listingId, uint256 expectedPaymentAmount)`** performing a PancakeSwap `swapExactETHForTokens` on WBNB→FREE that sends bought FREE to `FREEB` itself — with **amount spent and minimum output both caller-supplied**, no on-chain slippage guard, no TWAP, no access control.

Attack (BSC, fork at **35,123,710**, tx in block **35,123,711**, Jan 2024, tx `0x309523343cc1bb9d28b960ebf83175fac941b4a590830caccff44263d9a80ff0`; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`, contract `0x4512abb79f1f80830f4641caefc5ab33654a2d49`; DODO DPP fee-free flash of 500 WBNB `0x6098A563…B476`; FREE/WBNB pair `0x24721eC014e19eA0e3c965AeE2b138cf4b72e941`):
1. **pumps** the pool with all 500 WBNB → 10,333 FREE; pool goes 17,351 FREE / 296.87 WBNB → **6,474 FREE / 796.87 WBNB** (FREE spot triples);
2. calls **`buyToken(136.94e18, 5e18)`**: FREEB spends its entire **136.94 BNB** at the inflated price for almost no FREE (pool → 933.81 WBNB);
3. **dumps** its 10,333 FREE into the now-WBNB-heavy pool → **574.15 WBNB** out; repays 500 → **+74.15 WBNB**.

**Loss: ~74.15 WBNB.** Bug class: **price-oracle / AMM-spot manipulation → un-slippage-protected treasury swap (`expectedPaymentAmount` controlled by caller)**.

| Field | Value |
|---|---|
| Date | Jan 2024 (fork **35,123,710**, tx in 35,123,711) |
| Chain / block | BSC |
| Vulnerable contract | `FREEB` `0xAE3ADa8787245977832c6DaB2d4474D3943527Ab` (proxy; impl `0x8afEbC32…`) |
| Companion token | `FreeDom` (FREE) `0x8A43Eb772416f934DE3DF8F9Af627359632CB53F` (v0.8.19) |
| Victim pool | FREE/WBNB pair `0x24721eC014e19eA0e3c965AeE2b138cf4b72e941` |
| Attacker | EOA `0x835b45d3…c502` / contract `0x4512abb7…2d49` |
| Attack tx | `0x309523343cc1bb9d28b960ebf83175fac941b4a590830caccff44263d9a80ff0` |
| Loss | **+74.15 WBNB** |
| Bug class | Caller-priced `buyToken` + pump/dump |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Freedom_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Freedom_exp" (rewrite)

500 WBNB pump → `buyToken(136.94 BNB, 5 FREE)` → dump → **+74.15 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-Freedom_exp` forks BSC at block **35,123,710**:

- PoC: 136.94 BNB treasury spent; pool WBNB 296.87 → 933.81; noted profit **+74.15** (tx `0x30952334…0ff0`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/defi/slippage`.
