# 2026-08 — TectonicTonicOracleManipulation: Tectonic TONIC Thin-Oracle Collateral Manipulation — Over-Borrow Against Inflated Spot Mark

**Incident summary:** 1. Tectonic listed TONIC (its own illiquid governance token) as collateral with a 20% collateral factor. 2. The protocol’s internal oracle priced TONIC from a VVS + Crypto.com feed — effectively a spot / thin-market mark with no meaningful on-chain deviation/TWAP guard for this path. 3. Attacker pumped TONIC ~100–200× in ~20 minutes, posted huge tTONIC collateral on position 0x2dc6…, then borrowed real USDC/USDT/… against the inflated mark (Mango-style). 4. Cronos halted block production; only ~$6M reached Ethereum; most funds stayed on Cronos. 5. This PoC forks at 90,897,109 (oracle inflated + collateral live) and re-borrows 55M USDC + 45M USDT. Cronos contracts are not available via Etherscan V2 / Sourcify at build time. Behaviour below is confirmed on a live Cronos archive fork; Solidity under sources/ is RECONSTRUCTED teaching stubs marked as such. Oracle path (reconstructed): On-fork at 90,897,109: Collateral factor (live): markets(tTONIC) = (true, 0.2e18, …) — 20% CF. Borrow gate (reconstructed Comptroller/Socket): borrowAllowed → getAccountLiquidity, which multiplies tTONIC ba

**Loss: ~$75M (PeckShield ~$74M; researcher Weilin Li ~$66M then +~$8M → ~$75M). PoC drains 55M USDC + 45M USDT from tToken cash at the pre-borrow fork..** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/oracle/missing-validation · vuln/oracle/single-source**.

| Field | Value |
|---|---|
| Date | Aug 2026 (Cronos) |
| Chain / block | Cronos (chainId 25) |
| Vulnerable contract | Tectonic (@TectonicFi) — Compound-fork money market |
| Attacker | 0x4266a0E6…3652 |
| Attacker contract | 0xd3aaC8a1…f1F3 (deployed in setup tx) |
| Loss | ~$75M (PeckShield ~$74M; researcher Weilin Li ~$66M then +~$8M → ~$75M). PoC drains 55M USDC + 45M USDT from tToken cash at the pre-borrow fork. |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/oracle/missing-validation · vuln/oracle/single-source |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-TectonicTonicOracleManipulation_exp/TectonicTonicOracleManipulation_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-TectonicTonicOracleManipulation_exp" (rewrite)

1. Tectonic listed TONIC (its own illiquid governance token) as collateral with a 20% collateral factor. 2. The protocol’s internal oracle priced TONIC from a VVS + Crypto.com feed — effectively a spot / thin-market mark with no meaningful on-chain deviation/TWAP guard for this path. 3. Attacker pumped TONIC ~100–200× in ~20 minutes, posted huge tTONIC collateral on position 0x2dc6…, then borrowed real USDC/USDT/… against the inflated mark (Mango-style). 4. Cronos halted block production; only ~$6M reached Ethereum; most funds stayed on Cronos. 5. This PoC forks at 90,897,109 (oracle inflated + collateral live) and re-borrows 55M USDC + 45M USDT. Cronos contracts are not available via Etherscan V2 / Sourcify at build time. Behaviour below is confirmed on a live Cronos archive fork; Solidity under sources/ is RECONSTRUCTED teaching stubs marked as such. Oracle path (reconstructed): On-fork at 90,897,109: Collateral factor (live): markets(tTONIC) = (true, 0.2e18, …) — 20% CF. Borrow gate (reconstructed Comptroller/Socket): borrowAllowed → getAccountLiquidity, which multiplies tTONIC ba

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-TectonicTonicOracleManipulation_exp`: loss ~$75M (PeckShield ~$74M; researcher Weilin Li ~$66M then +~$8M → ~$75M). PoC drains 55M USDC + 45M USDT from tToken cash at the pre-borrow fork.; date Cronos (chainId 25).
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/oracle/missing-validation · vuln/oracle/single-source`.
