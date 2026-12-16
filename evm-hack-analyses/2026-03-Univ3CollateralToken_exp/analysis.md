# 2026-03 — Univ3CollateralToken: Univ3CollateralToken — Uni V3 position counted as collateral for every vault owned by the same minter

**Incident summary:** Univ3CollateralToken is the Uni-V3-position collateral adapter for a lending system (USDI / VaultController). When a user deposits a Uni V3 NFT into a vault, the contract appends the tokenId to an array keyed by vault.minter() — the minter's address — and balanceOf(vault) then sums the value of every position in that minter's array. Because a single minter can own arbitrarily many vaults (VaultController.mintVault() is permissionless), depositing one NFT inflates the borrowing power of *all* the minter's vaults simultaneously. The attacker held 30 vaults (IDs 40–69, confirmed in the trace [output.txt:1637]). The protocol's USDI reserve held 44,218 USDC of primary reserve and a USDC.e secondary reserve at the fork block [output.txt:1627]. The attacker: 1. Minted a single single-sided WETH Uni V3 position (3 WETH, no USDC.e side). 2. Deposited that one NFT against vault 40 via Univ3CollateralToken.deposit. 3. Because balanceOf keys off vault.minter(), every vault 40–69 now reported the *same* NFT as collateral, each granting a full single-vault borrowing capacity. 4. Borrowed USDC agai

**Loss: ~57,000 USD (USDC + USDC.e drained from the USDI reserve).** Bug class: **vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/access-control/broken-logic**.

| Field | Value |
|---|---|
| Date | Optimism / block 149,373,832 (fork) / 2026-03 |
| Chain / block | Optimism / block 149,373,832 (fork) / 2026-03 |
| Vulnerable contract | Univ3CollateralToken (proxy) — 0x7131FF92a3604966d7D96CCc9d596F7e9435195c; implementation 0x833A17FA29bc2772e4302823B7d39eDd7C4bB79a |
| Attacker | 0x1020C949C1c8658cEf8e473dbD3631AfE68C1938 |
| Attacker contract | 0x2fa6Fe6b5c8E372faBfC6eB8FA8118cB8fFC3f60 |
| Attack tx | 0x18e34ce214211afedb6008c0cd00d476ce71222643521dbff5e2b65cdb2ccb80 |
| Loss | ~57,000 USD (USDC + USDC.e drained from the USDI reserve) |
| Bug class | vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/access-control/broken-logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-Univ3CollateralToken_exp/Univ3CollateralToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-Univ3CollateralToken_exp" (rewrite)

Univ3CollateralToken is the Uni-V3-position collateral adapter for a lending system (USDI / VaultController). When a user deposits a Uni V3 NFT into a vault, the contract appends the tokenId to an array keyed by vault.minter() — the minter's address — and balanceOf(vault) then sums the value of every position in that minter's array. Because a single minter can own arbitrarily many vaults (VaultController.mintVault() is permissionless), depositing one NFT inflates the borrowing power of *all* the minter's vaults simultaneously. The attacker held 30 vaults (IDs 40–69, confirmed in the trace [output.txt:1637]). The protocol's USDI reserve held 44,218 USDC of primary reserve and a USDC.e secondary reserve at the fork block [output.txt:1627]. The attacker: 1. Minted a single single-sided WETH Uni V3 position (3 WETH, no USDC.e side). 2. Deposited that one NFT against vault 40 via Univ3CollateralToken.deposit. 3. Because balanceOf keys off vault.minter(), every vault 40–69 now reported the *same* NFT as collateral, each granting a full single-vault borrowing capacity. 4. Borrowed USDC agai

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-Univ3CollateralToken_exp`: loss ~57,000 USD (USDC + USDC.e drained from the USDI reserve); date Optimism / block 149,373,832 (fork) / 2026-03.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/access-control/broken-logic`.
