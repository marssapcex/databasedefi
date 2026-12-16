# 2026-01 — makina: Makina Finance Exploit — Self-Referential AUM Oracle Manipulation via Permissionless Re-Accounting

**Incident summary:** Makina is an on-chain asset-management vault. Users deposit USDC and receive DUSD (the MachineShare token). DUSD's "fair value" is the vault NAV per share: lastTotalAum / shareSupply, exposed by MachineShareOracle.getSharePrice(). A Curve StableSwap-NG DUSD/USDC pool uses that very oracle as DUSD's rate_oracle (_stored_rates()), so the Curve pool prices DUSD at exactly whatever NAV-per-share Makina reports. The NAV (lastTotalAum) is built from the vault's positions. A position's value is computed by Caliber._accountForPosition(), which runs a Weiroll script that reads live, manipulable Curve pool reserves and get_virtual_price() (3Pool, MIM/3Crv) and prices them with no manipulation resistance. Both the re-accounting call (accountForPosition) and the NAV refresh (Machine.updateTotalAum) are permissionless. So the attacker, in a single flash-loaned transaction: 1. Pumps the Curve pools that back the vault's positions (3Pool, MIM/3Crv) with ~280M USDC of borrowed liquidity, inflating the value the Caliber will attribute to its position. 2. Re-accounts the position (accountForPosition)

**Loss: ~$5.1M USDC drained from the DUSD/USDC pool (PoC reproduces $4,304,016 net profit over two runs; on-chain pool loss ≈ $5.1M, the live tx was also front-run by a MEV bot).** Bug class: **vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork at 24,273,361 (block-1) / January 2026 |
| Chain / block | Ethereum mainnet / fork at 24,273,361 (block-1) / January 2026 |
| Vulnerable contract | Caliber (accounting) — 0xD1A1C248B253f1fc60eACd90777B9A63F8c8c1BC (impl 0x06147e07…); Machine — 0x6b006870C83b1Cd49E766Ac9209f8d68763Df721; MachineShareOracle — 0x9434FeBA9eDc5D0Cedc128F417307f8d9afe8bc0 |
| Victim / pool | DUSD/USDC Curve StableSwap-NG pool — 0x32E616F4f17d43f9A5cd9Be0e294727187064cb3 (DUSD = the Makina MachineShare token 0x1e33E98a…) |
| Attacker | 0x2f934b0fd5c4f99bab37d47604a3a1aeadef1ccc |
| Attacker contract | 0x2c19b916b29e5170f75628d690623dedcafeca4c |
| Attack tx | 0x569733b8016ef9418f0b6bde8c14224d9e759e79301499908ecbcd956a0651f5 |
| Loss | ~$5.1M USDC drained from the DUSD/USDC pool (PoC reproduces $4,304,016 net profit over two runs; on-chain pool loss ≈ $5.1M, the live tx was also front-run by a MEV bot) |
| Bug class | vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-01-makina_exp/makina_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-01-makina_exp" (rewrite)

Makina is an on-chain asset-management vault. Users deposit USDC and receive DUSD (the MachineShare token). DUSD's "fair value" is the vault NAV per share: lastTotalAum / shareSupply, exposed by MachineShareOracle.getSharePrice(). A Curve StableSwap-NG DUSD/USDC pool uses that very oracle as DUSD's rate_oracle (_stored_rates()), so the Curve pool prices DUSD at exactly whatever NAV-per-share Makina reports. The NAV (lastTotalAum) is built from the vault's positions. A position's value is computed by Caliber._accountForPosition(), which runs a Weiroll script that reads live, manipulable Curve pool reserves and get_virtual_price() (3Pool, MIM/3Crv) and prices them with no manipulation resistance. Both the re-accounting call (accountForPosition) and the NAV refresh (Machine.updateTotalAum) are permissionless. So the attacker, in a single flash-loaned transaction: 1. Pumps the Curve pools that back the vault's positions (3Pool, MIM/3Crv) with ~280M USDC of borrowed liquidity, inflating the value the Caliber will attribute to its position. 2. Re-accounts the position (accountForPosition)

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-01-makina_exp`: loss ~$5.1M USDC drained from the DUSD/USDC pool (PoC reproduces $4,304,016 net profit over two runs; on-chain pool loss ≈ $5.1M, the live tx was also front-run by a MEV bot); date Ethereum mainnet / fork at 24,273,361 (block-1) / January 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
