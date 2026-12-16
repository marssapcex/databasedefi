# 2026-07 — BonzoLend: Bonzo Lend / Supra Oracle — BLS Zero-Signature Price Forgery

**Incident summary:** 1. Bonzo Lend prices ecosystem collateral (including SAUCE) from Supra's on-chain pull-oracle feed. It does not re-verify committee signatures; it reads the latest stored value. 2. Supra's update path calls verifyOracleProofV2 → requireRootVerified → requireHashVerified_V2 → BLS.verifySingle, which hands a pairing product to Hedera's BN254 precompile (0.0.8 / EIP-197 0x08). 3. The verifier never rejected the G1/G2 identity (zero) points. Wallet A submitted pair 425 (SAUCE/WHBAR) with committee ID 2 and signature [0,0]. Committee pubkey[2] was also the identity. The pairing product of identity inputs is mathematically 1, so the precompile returned true — not because a real signature existed, but because the equation held for the wrong inputs. 4. The forged root was accepted; packData wrote price 1030. Eight seconds later Wallet A borrowed ~6.63M USDC and ~34.5M WHBAR against 250 SAUCE collateral. Headline loss ~$9.05M. 5. This is a smart-contract cryptographic validation bug (missing zero-point checks), not a compromised oracle key (contrast Ostium). Supra deployed a fixed implementat

**Loss: ~$9.05M Wallet A principal (BlockSec / Bonzo Finance; excludes ~$1.0M white-hat Wallet B).** Bug class: **vuln/auth/signature-validation · vuln/oracle/missing-validation · vuln/oracle/price-manipulation · vuln/input-validation/missing-validation**.

| Field | Value |
|---|---|
| Date | Hedera mainnet (EVM chainId 295) / 2026-07-11 · PoC runs as pure-EVM teaching model |
| Chain / block | Hedera mainnet (EVM chainId 295) / 2026-07-11 · PoC runs as pure-EVM teaching model |
| Vulnerable contract | Supra BLS verifier requireHashVerified_V2 / BLS.verifySingle — Hedera 0.0.4323006, attack-time impl 0x63e0a27bc77ca817c89f5231d568c4e58100fbf0 |
| Victim / pool | 425 (SAUCE/WHBAR) |
| Attacker | Wallet A 0x9A4966152F6e10b33Cb7a37975e8619816d6a494 (0.0.10633526) |
| Attack tx | 0xd50c55e24eb8483ec55bf74e84fc9853d0f0fe36f64abdb812a2d9afa2a10a60 (Hedera 0.0.995584-1783731093-686041919, block 97504678) |
| Loss | ~$9.05M Wallet A principal (BlockSec / Bonzo Finance; excludes ~$1.0M white-hat Wallet B) |
| Bug class | vuln/auth/signature-validation · vuln/oracle/missing-validation · vuln/oracle/price-manipulation · vuln/input-validation/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-BonzoLend_exp/BonzoLend_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-BonzoLend_exp" (rewrite)

1. Bonzo Lend prices ecosystem collateral (including SAUCE) from Supra's on-chain pull-oracle feed. It does not re-verify committee signatures; it reads the latest stored value. 2. Supra's update path calls verifyOracleProofV2 → requireRootVerified → requireHashVerified_V2 → BLS.verifySingle, which hands a pairing product to Hedera's BN254 precompile (0.0.8 / EIP-197 0x08). 3. The verifier never rejected the G1/G2 identity (zero) points. Wallet A submitted pair 425 (SAUCE/WHBAR) with committee ID 2 and signature [0,0]. Committee pubkey[2] was also the identity. The pairing product of identity inputs is mathematically 1, so the precompile returned true — not because a real signature existed, but because the equation held for the wrong inputs. 4. The forged root was accepted; packData wrote price 1030. Eight seconds later Wallet A borrowed ~6.63M USDC and ~34.5M WHBAR against 250 SAUCE collateral. Headline loss ~$9.05M. 5. This is a smart-contract cryptographic validation bug (missing zero-point checks), not a compromised oracle key (contrast Ostium). Supra deployed a fixed implementat

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-BonzoLend_exp`: loss ~$9.05M Wallet A principal (BlockSec / Bonzo Finance; excludes ~$1.0M white-hat Wallet B); date Hedera mainnet (EVM chainId 295) / 2026-07-11 · PoC runs as pure-EVM teaching model.
- Registry classes: `vuln/auth/signature-validation · vuln/oracle/missing-validation · vuln/oracle/price-manipulation · vuln/input-validation/missing-validation`.
