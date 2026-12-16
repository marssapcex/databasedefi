# 2026-06 — OLPC: OLPC Exploit — Owner decimalsValue Misconfig Amplifies Pair-Side Burn → amountIn=0 Supporting-Fee Drain

**Incident summary:** 1. OLPCToken overrides ERC20 _update (OLPCToken.sol:1403-1481). When OLPC leaves the PancakeSwap pair (from == swapPair), the hook burns value * decimalsValue OLPC out of the pair and then zeroes the recipient's amount (OLPCToken.sol:1441-1449). 2. decimalsValue is an owner-settable scalar (OLPCToken.sol:1773-1775). At the fork block it was misconfigured to 7,326,680,472,586,200,649 (~7.33e18) instead of 1 (decimalsValue() → output.txt:148), so any OLPC outflow of v from the pair destroys v × 7.33e18 OLPC — an enormous multiplier. 3. The attacker drives this multiplier with a sync() / dust-transfer / skim() loop (OLPC_exp.sol:95-100). skim() pushes the pair's *excess* OLPC out to a receiver; that outflow triggers the hook, which burns excess × decimalsValue from the pair. Each pass collapses the pair's OLPC reserve by ~10× — from 51,928,295 OLPC down to 0.3755 OLPC (Sync r1: output.txt:154 → output.txt:1790). 4. With the OLPC reserve crushed to dust, the attacker sells 9 OLPC into the pair (net 8.1 OLPC after OLPC's 10% sell tax, output.txt:1797), leaving the pair holding 8.475 OLPC

**Loss: ~1,115,903.66 USDT drained — the OLPC/LABUBU pair's LABUBU reserve was routed out through WBNB into USDT (USDT out: output.txt:1978).** Bug class: **vuln/access-control/centralization · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork block 105,326,392 / June 2026 |
| Chain / block | BSC (chainId 56) / fork block 105,326,392 / June 2026 |
| Vulnerable contract | OLPCToken — 0x58815CDF9955121a6274680ab396a36FC9e00000 |
| Victim / pool | OLPC/LABUBU PancakeV2 pair — 0xedB7DCB4cDFEc957F8Df5cBf5E94229a6CC9F365 (token0 = LABUBU, token1 = OLPC) |
| Attacker | 0x18d6c39ae9e537f948aa2212d44d8c23944fc188 |
| Attacker contract | 0x18d6c39ae9e537f948aa2212d44d8c23944fc188 |
| Attack tx | 0x8dabb60a94e5124462e5f494a25c14bcd52f6f4d1f7c665a249496f4c6c24764 |
| Loss | ~1,115,903.66 USDT drained — the OLPC/LABUBU pair's LABUBU reserve was routed out through WBNB into USDT (USDT out: output.txt:1978) |
| Bug class | vuln/access-control/centralization · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-OLPC_exp/OLPC_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-OLPC_exp" (rewrite)

1. OLPCToken overrides ERC20 _update (OLPCToken.sol:1403-1481). When OLPC leaves the PancakeSwap pair (from == swapPair), the hook burns value * decimalsValue OLPC out of the pair and then zeroes the recipient's amount (OLPCToken.sol:1441-1449). 2. decimalsValue is an owner-settable scalar (OLPCToken.sol:1773-1775). At the fork block it was misconfigured to 7,326,680,472,586,200,649 (~7.33e18) instead of 1 (decimalsValue() → output.txt:148), so any OLPC outflow of v from the pair destroys v × 7.33e18 OLPC — an enormous multiplier. 3. The attacker drives this multiplier with a sync() / dust-transfer / skim() loop (OLPC_exp.sol:95-100). skim() pushes the pair's *excess* OLPC out to a receiver; that outflow triggers the hook, which burns excess × decimalsValue from the pair. Each pass collapses the pair's OLPC reserve by ~10× — from 51,928,295 OLPC down to 0.3755 OLPC (Sync r1: output.txt:154 → output.txt:1790). 4. With the OLPC reserve crushed to dust, the attacker sells 9 OLPC into the pair (net 8.1 OLPC after OLPC's 10% sell tax, output.txt:1797), leaving the pair holding 8.475 OLPC

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-OLPC_exp`: loss ~1,115,903.66 USDT drained — the OLPC/LABUBU pair's LABUBU reserve was routed out through WBNB into USDT (USDT out: output.txt:1978); date BSC (chainId 56) / fork block 105,326,392 / June 2026.
- Registry classes: `vuln/access-control/centralization · vuln/oracle/price-manipulation`.
