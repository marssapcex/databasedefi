# 2026-06 — JB: JB Exploit — Gateway-Driven sell → PoolBurn(pool) + sync() AMM-Reserve Drain (Venus-leveraged)

**Incident summary:** 1. The attacker takes a free WBNB flash loan of 417,464.10 WBNB from a permissionless flash lender (output.txt:1646), supplies all of it to Venus as collateral (vWBNB.mint, output.txt:1672), and borrows 70,000,000 USDT against it (vUSDT.borrow, output.txt:1738). 2. That 70M USDT is fed into the unverified JB gateway (0x1B5732…CAE6d7) through a "bootstrap" selector 0xd680aabd (output.txt:2086). The gateway swaps the full 70M USDT into the pair, buying out almost all of the pool's JB (119,907,137 JB out, output.txt:2153). The pair, which started at 50,000 USDT / 119,993,000 JB (output.txt:2090), is now a USDT-heavy, JB-starved pool: 70,050,000 USDT / 85,862 JB (output.txt:2152). 3. The attacker then calls the gateway's cycle selector 0x53a9fcbc 16 times (output.txt:2254 … output.txt:4789). Each cycle does two things to the pair: (a) it sells a tranche of JB back into the pool, pulling USDT out (a Swap with amount1In = JB, amount0Out = USDT), then (b) it invokes the JB token's privileged PoolBurn primitive — JB::b1faeac6(amount) (output.txt:2396) — which burns JB directly out of the pai

**Loss: 49,958.06 USDT — drained from the JB/USDT PancakeSwap pair via the JB gateway (BSC; 18-decimal BSC-USDT).** Bug class: **vuln/access-control/missing-auth · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork 104,980,466 / June 2026 |
| Chain / block | BSC (chainId 56) / fork 104,980,466 / June 2026 |
| Vulnerable contract | JB gateway 0x1B5732Eb98911c25acf7bDfAffB9409782CAE6d7 (unverified) — #code; drives the JB token's PoolBurn(pool)+sync() primitive |
| Victim / pool | JB/USDT PancakeV2 pair — 0x43932cbb49c363F68655b5Ad2950ED4630CB49F8 (token0 = USDT, token1 = JB) |
| Attacker | 0xd99e1abfc5dd5034d7ff63828d16c5e945d1b856 |
| Attacker contract | 0xcc21c75f9e13054667663f9ed37f41e65b52dee7 (on-chain; the PoC redeploys logic as JBExploit, which the trace shows at the Foundry default address 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f) |
| Attack tx | 0x54e120b8d62a9d7cef94bf51f1f5b8aa13565d76d8797a79afeeb25ed0e1dc25 |
| Loss | 49,958.06 USDT — drained from the JB/USDT PancakeSwap pair via the JB gateway (BSC; 18-decimal BSC-USDT) |
| Bug class | vuln/access-control/missing-auth · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-JB_exp/JB_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-JB_exp" (rewrite)

1. The attacker takes a free WBNB flash loan of 417,464.10 WBNB from a permissionless flash lender (output.txt:1646), supplies all of it to Venus as collateral (vWBNB.mint, output.txt:1672), and borrows 70,000,000 USDT against it (vUSDT.borrow, output.txt:1738). 2. That 70M USDT is fed into the unverified JB gateway (0x1B5732…CAE6d7) through a "bootstrap" selector 0xd680aabd (output.txt:2086). The gateway swaps the full 70M USDT into the pair, buying out almost all of the pool's JB (119,907,137 JB out, output.txt:2153). The pair, which started at 50,000 USDT / 119,993,000 JB (output.txt:2090), is now a USDT-heavy, JB-starved pool: 70,050,000 USDT / 85,862 JB (output.txt:2152). 3. The attacker then calls the gateway's cycle selector 0x53a9fcbc 16 times (output.txt:2254 … output.txt:4789). Each cycle does two things to the pair: (a) it sells a tranche of JB back into the pool, pulling USDT out (a Swap with amount1In = JB, amount0Out = USDT), then (b) it invokes the JB token's privileged PoolBurn primitive — JB::b1faeac6(amount) (output.txt:2396) — which burns JB directly out of the pai

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-JB_exp`: loss 49,958.06 USDT — drained from the JB/USDT PancakeSwap pair via the JB gateway (BSC; 18-decimal BSC-USDT); date BSC (chainId 56) / fork 104,980,466 / June 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
