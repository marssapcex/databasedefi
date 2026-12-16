# 2026-09 — PrimeFinance: PrimeFi verifyReport — permissionless stale Chainlink Data Streams report inflates PRFI and empties the WHYPE reserve

**Incident summary:** PrimeFi's HyperEVM market prices PRFI through DataStreamConsumer, a Chainlink Data Streams middleware. Anyone may call verifyReport. The function does not skip the signature check: verifierProxy.verify still runs the DON threshold signatures. It then writes oracleData[feedId].answer = report.price and sets updatedAt from the report, even when that report is older than the price already stored. The attacker replays two captured, genuinely signed reports. The PRFI feed moves to about $0.1101 against a market price of about $0.0021 (~52×). The incident write-up is PrimeFi's and Defimon's; this PoC does not print the price, it replays the same report bytes through the live verifier with no vm.store. With the feed inflated, a 100 WHYPE Morpho flash loan buys PRFI from the thin WHYPE/PRFI pair, supplies it to the Aave-fork pool, and borrows 425.521620381705945356 WHYPE [output.txt:315], which is the entire aWHYPE balance (the post-borrow balanceOf(aWHYPE) is 0 [output.txt:547]). The flash loan is repaid. PoC profit is 397.021620381705945356 WHYPE [output.txt:8] because the constant-product

**Loss: 425.521620381705945356 WHYPE borrowed out of the lending reserve (aWHYPE balance after the borrow is 0). PoC net profit 397.021620381705945356 WHYPE after a 100 WHYPE Morpho flash loan and 28.5 WHYPE spent buying PRFI [o.** Bug class: **vuln/oracle/stale-price · vuln/access-control/missing-auth · vuln/defi/undercollateralized-borrow · vuln/auth/signature-replay**.

| Field | Value |
|---|---|
| Date | HyperEVM (chain id 999) / exploit block 46,060,987, fork parent 46,060,986 / 16 September 2026 |
| Chain / block | HyperEVM (chain id 999) / exploit block 46,060,987, fork parent 46,060,986 / 16 September 2026 |
| Vulnerable contract | DataStreamConsumer — 0x04EDBF3904789d80B0C991e0B66577F2208A2bE6 |
| Victim / pool | Aave-fork lending pool 0xb339448E13E273f6F46e3390e0932Ab7fF9F113F; WHYPE reserve sits in aWHYPE 0xCF4642EF89683D0299B59738b1Cc3AC0177348Ba |
| Attacker | 0x19bc1c7fD4Aa93F540498499b8f5B4FC3DDE5A52 |
| Attacker contract | 0x817D33738D979eD899ff2f6e9332246a2F2a6Da1 (deployed and self-called in the exploit tx) |
| Attack tx | 0xff990876d863a61732779c341991215856c89420b84daaf31eece7ecd5ff4243 |
| Loss | 425.521620381705945356 WHYPE borrowed out of the lending reserve (aWHYPE balance after the borrow is 0). PoC net profit 397.021620381705945356 WHYPE after a 100 WHYPE Morpho flash loan and 28.5 WHYPE spent buying PRFI [output.txt:7]. The real transaction netted ~398.7020 WHYPE after spending 26.82 WHYPE on PRFI. Headline ~$33.4K |
| Bug class | vuln/oracle/stale-price · vuln/access-control/missing-auth · vuln/defi/undercollateralized-borrow · vuln/auth/signature-replay |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-PrimeFinance_exp/PrimeFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-PrimeFinance_exp" (rewrite)

PrimeFi's HyperEVM market prices PRFI through DataStreamConsumer, a Chainlink Data Streams middleware. Anyone may call verifyReport. The function does not skip the signature check: verifierProxy.verify still runs the DON threshold signatures. It then writes oracleData[feedId].answer = report.price and sets updatedAt from the report, even when that report is older than the price already stored. The attacker replays two captured, genuinely signed reports. The PRFI feed moves to about $0.1101 against a market price of about $0.0021 (~52×). The incident write-up is PrimeFi's and Defimon's; this PoC does not print the price, it replays the same report bytes through the live verifier with no vm.store. With the feed inflated, a 100 WHYPE Morpho flash loan buys PRFI from the thin WHYPE/PRFI pair, supplies it to the Aave-fork pool, and borrows 425.521620381705945356 WHYPE [output.txt:315], which is the entire aWHYPE balance (the post-borrow balanceOf(aWHYPE) is 0 [output.txt:547]). The flash loan is repaid. PoC profit is 397.021620381705945356 WHYPE [output.txt:8] because the constant-product

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-PrimeFinance_exp`: loss 425.521620381705945356 WHYPE borrowed out of the lending reserve (aWHYPE balance after the borrow is 0). PoC net profit 397.021620381705945356 WHYPE after a 100 WHYPE Morpho flash loan and 28.5 WHYPE spent buying PRFI [output.txt:7]. The real transaction netted ~398.7020 WHYPE after spending 26.82 WHYPE on PRFI. Headline ~$33.4K; date HyperEVM (chain id 999) / exploit block 46,060,987, fork parent 46,060,986 / 16 September 2026.
- Registry classes: `vuln/oracle/stale-price · vuln/access-control/missing-auth · vuln/defi/undercollateralized-borrow · vuln/auth/signature-replay`.
