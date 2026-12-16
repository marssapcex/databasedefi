# 2026-08 — AtomicAtomicLendingOracleManipulation: Atomic (AtomicLending) — Signature Replay + Flash-Loan Spot Manipulation on Arbitrum (~$29,984)

**Incident summary:** Two independent alerts describe the same drain from two depths: - DefimonAlerts (first responder) reported the *observable* pattern: a fresh EOA flash-loaned ARB from Aave V3, manipulated the Uniswap V3 ARB/USDC.e pool used to value the protocol's concentrated-liquidity position and lending collateral, then unwound the mispriced LP and withdrew more than deposited, routing ARB→WETH→USDC for ~$29,984. - SlowMist TI then pinned the *primary root cause*: a signature replay in business logic 0x62cc…4a0a (selector 0xa806010f, partialBurn). The signed manager digest did not bind the position ID, position manager, caller, nonce, deadline, or chain ID — so one manager signature was replayed across 21 different position IDs, authorizing unauthorized full Uniswap V3 LP burns. The flash-loan spot manipulation is the economic amplifier that maximized what those unauthorized burns extracted. Net: an unbound signature (authorization) × a spot-price oracle (valuation) × a flash loan (size) = a risk-free, self-repaying ~$29,984 USDC drain in a single transaction. Core vault / strategy / business-log

**Loss: ~$29,984.27 USDC (native USDC on Arbitrum).** Bug class: **vuln/auth/signature-replay · vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/flash-loan**.

| Field | Value |
|---|---|
| Date | 2026-08-07 |
| Chain / block | Arbitrum One (chainId 42161) |
| Vulnerable contract | Atomic — non-custodial leveraged trading + isolated AtomicLending (@atomic__green) |
| Victim / pool | 0xF617a3Ad…69d9 |
| Attacker | 0xf8803DaE…6C7E (fresh, nonce 1) |
| Attack tx | 0xbd4a009c…3a9a (block 492104035) |
| Loss | ~$29,984.27 USDC (native USDC on Arbitrum) |
| Bug class | vuln/auth/signature-replay · vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/flash-loan |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-AtomicAtomicLendingOracleManipulation_exp/AtomicAtomicLendingOracleManipulation_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-AtomicAtomicLendingOracleManipulation_exp" (rewrite)

Two independent alerts describe the same drain from two depths: - DefimonAlerts (first responder) reported the *observable* pattern: a fresh EOA flash-loaned ARB from Aave V3, manipulated the Uniswap V3 ARB/USDC.e pool used to value the protocol's concentrated-liquidity position and lending collateral, then unwound the mispriced LP and withdrew more than deposited, routing ARB→WETH→USDC for ~$29,984. - SlowMist TI then pinned the *primary root cause*: a signature replay in business logic 0x62cc…4a0a (selector 0xa806010f, partialBurn). The signed manager digest did not bind the position ID, position manager, caller, nonce, deadline, or chain ID — so one manager signature was replayed across 21 different position IDs, authorizing unauthorized full Uniswap V3 LP burns. The flash-loan spot manipulation is the economic amplifier that maximized what those unauthorized burns extracted. Net: an unbound signature (authorization) × a spot-price oracle (valuation) × a flash loan (size) = a risk-free, self-repaying ~$29,984 USDC drain in a single transaction. Core vault / strategy / business-log

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-AtomicAtomicLendingOracleManipulation_exp`: loss ~$29,984.27 USDC (native USDC on Arbitrum); date 2026-08-07.
- Registry classes: `vuln/auth/signature-replay · vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/flash-loan`.
