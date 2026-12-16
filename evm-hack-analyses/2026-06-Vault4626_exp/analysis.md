# 2026-06 — Vault4626: Vault4626 — Donation of Non-Asset WETH Inflates totalAssets() and Is Paid Out on redeem()

**Incident summary:** 1. totalAssets() (Vault4626.sol:496-536) returns idle USDC + LP value plus TWAP-quoted vault balances of the non-asset token (WETH): 2. redeem() (Vault4626.sol:390-490) sizes the USDC payout from convertToAssets(shares) (which uses inflated totalAssets()), then additionally transfers a pro-rata share of the vault's WETH to the redeemer. 3. Attack: Morpho-flash USDC → deposit for almost all shares → Balancer-flash WETH and donate it to the vault → redeem inflated shares → receive both overpriced USDC and the donated WETH → swap surplus USDC to WETH → repay flash loans → keep ~13.53 WETH. 4. Reproduced: attacker WETH 4.837 → 18.367 (output.txt); vault totalAssets drops sharply. 1. Do not count unsolicited non-asset balances in totalAssets() unless they are already reserved for a specific LP/fee accounting bucket that is not also transferred on redeem. 2. Prefer: only count strategy-reported balances; ignore raw balanceOf(vault) for non-asset tokens that redeem will pay out. 3. Donation-attack hardening: track accounting balances (not raw ERC20 balances) for share price. - Attack tx: ht

**Loss: ~13.53 WETH profit (18366634484619156667 − 4837426434749649311 = 13529208039869487356 wei).** Bug class: **vuln/defi/donation-attack · vuln/logic/incorrect-accounting · vuln/defi/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | Base / 47,958,574 / June 2026 |
| Chain / block | Base / 47,958,574 / June 2026 |
| Vulnerable contract | Vault4626 impl — 0xD08579102fc28355C5839019b730Ce58F84E6a4d |
| Victim / pool | USDC (0x8335…2913) / WETH (0x4200…0006) |
| Attacker | 0xA27eAE743Cd8C03E9b7c25ebF43DADbBC6Df9bFA |
| Attack tx | 0x2f2e12fbdf541c28f3667153e5338f73a313096338dc5ca592453566debcd790 |
| Loss | ~13.53 WETH profit (18366634484619156667 − 4837426434749649311 = 13529208039869487356 wei) |
| Bug class | vuln/defi/donation-attack · vuln/logic/incorrect-accounting · vuln/defi/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-Vault4626_exp/Vault4626_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-Vault4626_exp" (rewrite)

1. totalAssets() (Vault4626.sol:496-536) returns idle USDC + LP value plus TWAP-quoted vault balances of the non-asset token (WETH): 2. redeem() (Vault4626.sol:390-490) sizes the USDC payout from convertToAssets(shares) (which uses inflated totalAssets()), then additionally transfers a pro-rata share of the vault's WETH to the redeemer. 3. Attack: Morpho-flash USDC → deposit for almost all shares → Balancer-flash WETH and donate it to the vault → redeem inflated shares → receive both overpriced USDC and the donated WETH → swap surplus USDC to WETH → repay flash loans → keep ~13.53 WETH. 4. Reproduced: attacker WETH 4.837 → 18.367 (output.txt); vault totalAssets drops sharply. 1. Do not count unsolicited non-asset balances in totalAssets() unless they are already reserved for a specific LP/fee accounting bucket that is not also transferred on redeem. 2. Prefer: only count strategy-reported balances; ignore raw balanceOf(vault) for non-asset tokens that redeem will pay out. 3. Donation-attack hardening: track accounting balances (not raw ERC20 balances) for share price. - Attack tx: ht

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-Vault4626_exp`: loss ~13.53 WETH profit (18366634484619156667 − 4837426434749649311 = 13529208039869487356 wei); date Base / 47,958,574 / June 2026.
- Registry classes: `vuln/defi/donation-attack · vuln/logic/incorrect-accounting · vuln/defi/flash-loan-attack`.
