# 2026-04 — ThetanutsVaultShareRounding: Thetanuts BTC/USD Vault Exploit — ERC4626-Style First-Depositor Share Rounding at totalSupply() == 0

**Incident summary:** 1. The Thetanuts BTC/USD covered-call vault at 0x80b8EEb3… was in a degenerate state: it held 15,179,557 sats of WBTC (output.txt:1592) while its totalSupply() was 0 (output.txt:1596). No shares existed, yet assets did — so the next minted share would represent a claim on assets it never paid for. 2. The attacker took a fee-free 10 WBTC flash loan from Morpho Blue (output.txt:1617) purely as working capital — they needed WBTC on hand to deposit, not to manipulate any price. 3. Inside the Morpho callback they made a dust deposit of 2 sats (deposit(2)), which minted exactly 1 share (output.txt:1626-1643). This bootstrapped totalSupply from 0 to 1 and seeded the share-price reference. 4. They then made the main deposit of 468,000,000 sats (deposit(468000000)), which minted 468,000,000 shares (output.txt:1646-1663) at a ~1:1 share rate. The attacker now held 468,000,001 shares (output.txt:1667) — the *entire* share supply — against a vault whose WBTC balance was now 483,179,559 sats (output.txt:1655) (their 468,000,002 sats of deposits plus the 15,179,557 sats that were already sitting t

**Loss: 0.15177162 WBTC (15,177,162 sats) drained from the Thetanuts BTC/USD vault's pre-existing balance — see attack tx 0x1bc83899….** Bug class: **vuln/arithmetic/rounding · vuln/arithmetic/precision-loss**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 24,923,218 / Apr 2026 |
| Chain / block | Ethereum mainnet / fork block 24,923,218 / Apr 2026 |
| Vulnerable contract | Thetanuts BTC/USD covered-call vault — 0x80b8EEb34A2Ba5dd90c61e02a12eA30515dCa6f5 (held WBTC while totalSupply() == 0) |
| Victim / pool | Same address; the prize is the 15,179,557 sats (~0.1518 WBTC) the vault held with zero shares outstanding |
| Attacker | 0xAea2d93328242389B3e34271252b1bC9253b718a |
| Attacker contract | 0xE26F5a496db55De2a69Bdc4EEF023927B3c2A209 (historical; PoC re-implements its logic) |
| Attack tx | 0x1bc83899060c27106b6fb4257b208925085794e83b21c444854442fd3554862c |
| Loss | 0.15177162 WBTC (15,177,162 sats) drained from the Thetanuts BTC/USD vault's pre-existing balance — see attack tx 0x1bc83899… |
| Bug class | vuln/arithmetic/rounding · vuln/arithmetic/precision-loss |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-ThetanutsVaultShareRounding_exp/ThetanutsVaultShareRounding_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-ThetanutsVaultShareRounding_exp" (rewrite)

1. The Thetanuts BTC/USD covered-call vault at 0x80b8EEb3… was in a degenerate state: it held 15,179,557 sats of WBTC (output.txt:1592) while its totalSupply() was 0 (output.txt:1596). No shares existed, yet assets did — so the next minted share would represent a claim on assets it never paid for. 2. The attacker took a fee-free 10 WBTC flash loan from Morpho Blue (output.txt:1617) purely as working capital — they needed WBTC on hand to deposit, not to manipulate any price. 3. Inside the Morpho callback they made a dust deposit of 2 sats (deposit(2)), which minted exactly 1 share (output.txt:1626-1643). This bootstrapped totalSupply from 0 to 1 and seeded the share-price reference. 4. They then made the main deposit of 468,000,000 sats (deposit(468000000)), which minted 468,000,000 shares (output.txt:1646-1663) at a ~1:1 share rate. The attacker now held 468,000,001 shares (output.txt:1667) — the *entire* share supply — against a vault whose WBTC balance was now 483,179,559 sats (output.txt:1655) (their 468,000,002 sats of deposits plus the 15,179,557 sats that were already sitting t

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-ThetanutsVaultShareRounding_exp`: loss 0.15177162 WBTC (15,177,162 sats) drained from the Thetanuts BTC/USD vault's pre-existing balance — see attack tx 0x1bc83899…; date Ethereum mainnet / fork block 24,923,218 / Apr 2026.
- Registry classes: `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
