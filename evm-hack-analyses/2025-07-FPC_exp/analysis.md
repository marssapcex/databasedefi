# 2025-07 — FPC Token (BSC): on every sell `_update` calls `burnLpToken(65%)`, which moves the **pair's own FPC balance** to treasury/reward and `pair.sync()`s — no USDT leaves — collapsing `k`; a small seller then swaps out the USDT side: 4,671,581.53 USDT

**Incident summary:** `FPC` (`Token`, `0xB192D4A737430AA61CEA4Ce9bFb6432f7D42592F`, BSC, v0.8.24 optimizer 200) is a "tax/deflation" token whose ERC-20 `_update` hook adds buy/sell logic. On a **sell** (any transfer into the FPC/USDT PancakeSwap-V2 pair `0xa1e08E10Eb09857A8C6F2Ef6CCA297c1a081eD6B`, token0 = USDT, token1 = FPC) it calls `burnLpToken(value * 65 / 100)` (future_token.sol:165-166). **`burnLpToken` does not burn the seller's tokens — it reaches into the pool's own FPC balance**, transfers `treasuryAmount + rewardAmount` (together the full 65%) **out of the pair** to treasury/reward addresses, and calls **`pair.sync()`** (:202-215). That is an uncompensated removal of one side of the pool's reserves: FPC leaves the pair, **no USDT leaves**, and `sync()` forces the pair to accept the shrunken FPC balance as its reserve — `k = USDT · FPC` collapses and FPC's marginal price explodes (broken AMM invariant / incorrect order of operations / slippage).

Attack (BSC, block **52,624,701** (forked at 52,624,700), **July 2025**, tx `0x3a9dd216fb6314c013fa8c4f85bfbbe0ed0a73209f54c57c1aab02ba989f5937`; attacker EOA `0x18dd258631b23777c101440380bf053c79db3d9d`, contract `0xbf6e706d505e81ad1f73bbc0babfe2b414ba3eb3`; PancakeV3 USDT flash `0x92b7807bF19b7DDdf89b706143896d05228f3121`):
1. flash-borrows USDT; buys FPC from the pair;
2. sells small amounts back — each sell triggers `burnLpToken` (65% of the pair's FPC sent to treasury/reward) + `sync()`, ratcheting the FPC reserve down while the USDT reserve stays;
3. swaps a little FPC in for nearly the entire USDT side;
4. attacker USDT 26.54 → **4,671,608.07**; net **≈+4,671,581.53 USDT (~$4.67M)**.

**Loss: ~4.67M USDT.** Bug class: **broken AMM invariant via an uncompensated, sell-triggered reserve burn (token-side liquidity deletion + `sync()`)**.

| Field | Value |
|---|---|
| Date | July 2025 (block **52,624,701**) |
| Chain / block | BSC |
| Vulnerable contract | `FPC` (`Token`) `0xB192D4A737430AA61CEA4Ce9bFb6432f7D42592F` (v0.8.24) |
| Victim pool | FPC/USDT pair `0xa1e08E10Eb09857A8C6F2Ef6CCA297c1a081eD6B` |
| Flash source | PancakeV3 USDT `0x92b7807bF19b7DDdf89b706143896d05228f3121` |
| Attacker | EOA `0x18dd2586…3d9d` / contract `0xbf6e706d…3eb3` |
| Attack tx | `0x3a9dd216fb6314c013fa8c4f85bfbbe0ed0a73209f54c57c1aab02ba989f5937` |
| Loss | **≈+4,671,581.53 USDT (~$4.67M)** |
| Bug class | Sell-triggered pair burn + sync |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-FPC_exp/FPC_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "FPC_exp" (rewrite)

Flash USDT → buy FPC → sell triggers `burnLpToken(65%)` from pair + `sync()` → swap small FPC for ~4.67M USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-FPC_exp` forks BSC at block **52,624,700**:

- PoC: USDT 26.54 → 4,671,608.07; **≈+4,671,581.53 USDT** (tx `0x3a9dd216…5937`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/incorrect-order-of-operations · vuln/defi/slippage`.
