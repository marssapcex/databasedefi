# 2026-05 — FractalProtocol: Fractal Protocol Exploit — Stale-Price / Retroactive-Yield Arbitrage via Permissionless compute()

**Incident summary:** Fractal's Vault is a yield-bearing wrapper: you deposit() USDC.e and receive USDF receipt tokens priced at an internal tokenPrice (≈ how many USDC.e one USDF is worth). The price grows each day by a fixed APR. The growth is materialized lazily by _compute() (Vault.sol:1331-1352), which walks the price forward day-by-day but advances at most 30 days per call (if (x >= 30) break;). Two facts combine into a free-money machine: 1. compute() is permissionless (Vault.sol:1166-1168) — anyone can ratchet the stored tokenPrice up to its true, time-elapsed value at will. 2. The vault's price was badly stale. The stored currentPeriod was day 1159 while the real day-of-year (block.timestamp) was day 1237 — a 78-day backlog of uncredited price growth. Because each deposit() first calls _compute() but that call is capped at 30 days, a single deposit can only realize part of the backlog. The attacker: 1. Flash-borrows ~1.40M USDC.e (Aave + Balancer + 6 Uniswap-V3/Algebra pools, stacked). 2. deposit(1,403,259,557,958) — the deposit's internal _compute() advances the price only 30 days (period 1159 →

**Loss: 13,707.72 USDC.e (13,707,715,574 raw, 6 dp) — ≈ $13.7K, the entire withdrawal buffer + accrued yield of the Fractal USDF vault.** Bug class: **vuln/oracle/stale-price · vuln/access-control/missing-auth · vuln/logic/incorrect-order-of-operations**.

| Field | Value |
|---|---|
| Date | Arbitrum One / 465,420,021 / 2026-05-22 |
| Chain / block | Arbitrum One / 465,420,021 / 2026-05-22 |
| Vulnerable contract | Fractal Vault (proxy) — 0x80e1a981285181686a3951B05dEd454734892a09 — logic impl 0x038C8535269E4AdC083Ba90388f15788174d7da7 |
| Victim / pool | USDF — 0xae48b7C8e096896E32D53F10d0Bf89f82ec7b987 (logic impl 0xf8a13864378C8eB6883A6c98B5B23eA068d8c25F) |
| Attacker | 0xE2AceC13c6d1AAcA584F827a22F2e4A02131e39a |
| Attacker contract | 0x43514743caa5a7d4a8b07f5d25fb242391bbc8da (PoC deploys an equivalent at 0x5615…b72f) |
| Attack tx | 0x20db78913a51c3b3aece860ea142c240f3f8fa3b5bbf533a3d1d48eed857e10f |
| Loss | 13,707.72 USDC.e (13,707,715,574 raw, 6 dp) — ≈ $13.7K, the entire withdrawal buffer + accrued yield of the Fractal USDF vault |
| Bug class | vuln/oracle/stale-price · vuln/access-control/missing-auth · vuln/logic/incorrect-order-of-operations |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-FractalProtocol_exp/FractalProtocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-FractalProtocol_exp" (rewrite)

Fractal's Vault is a yield-bearing wrapper: you deposit() USDC.e and receive USDF receipt tokens priced at an internal tokenPrice (≈ how many USDC.e one USDF is worth). The price grows each day by a fixed APR. The growth is materialized lazily by _compute() (Vault.sol:1331-1352), which walks the price forward day-by-day but advances at most 30 days per call (if (x >= 30) break;). Two facts combine into a free-money machine: 1. compute() is permissionless (Vault.sol:1166-1168) — anyone can ratchet the stored tokenPrice up to its true, time-elapsed value at will. 2. The vault's price was badly stale. The stored currentPeriod was day 1159 while the real day-of-year (block.timestamp) was day 1237 — a 78-day backlog of uncredited price growth. Because each deposit() first calls _compute() but that call is capped at 30 days, a single deposit can only realize part of the backlog. The attacker: 1. Flash-borrows ~1.40M USDC.e (Aave + Balancer + 6 Uniswap-V3/Algebra pools, stacked). 2. deposit(1,403,259,557,958) — the deposit's internal _compute() advances the price only 30 days (period 1159 →

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-FractalProtocol_exp`: loss 13,707.72 USDC.e (13,707,715,574 raw, 6 dp) — ≈ $13.7K, the entire withdrawal buffer + accrued yield of the Fractal USDF vault; date Arbitrum One / 465,420,021 / 2026-05-22.
- Registry classes: `vuln/oracle/stale-price · vuln/access-control/missing-auth · vuln/logic/incorrect-order-of-operations`.
