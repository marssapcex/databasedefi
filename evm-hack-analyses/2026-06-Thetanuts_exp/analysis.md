# 2026-06 — Thetanuts: Thetanuts Exploit — Zero-Cost Index-Vault mint() via Rounding-Down Component Deposits

**Incident summary:** 1. The Thetanuts index vault is an "index of vaults": one index share is backed by a pro-rata basket of *component vault* shares (BTC-USD, ETH-USD, AVAX-USD, BNB-USD, MATIC-USD). claim(amount) burns index shares and hands the caller the corresponding basket; mint(amount) does the inverse — it pulls the pro-rata basket from the caller via transferFrom and credits amount new index shares. 2. The fatal flaw is that mint(amount) computes each component's required deposit as amount * componentBalance / totalSupply with integer division and no round-up / no zero-check. When totalSupply is large relative to amount, that quotient truncates to 0, so mint() pulls 0 of every component yet still mints amount brand-new index shares. 3. The attacker flash-loaned the vault's *entire* circulating index supply from Aave — 153,054,600,569 shares (the aToken held 153,054,600,572, the attacker left a residual of 3) (output.txt:1625-1627) — and claim()ed it, burning the whole supply and pulling the entire component basket into the attack contract (output.txt:1640-1641). 4. After the claim, totalSupply co

**Loss: 105,471.50 USDC drained (plus residual AVAX/BNB/MATIC component-vault shares forwarded to the profit receiver).** Bug class: **vuln/arithmetic/rounding · vuln/arithmetic/precision-loss**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 25,323,328 / Jun 2026 |
| Chain / block | Ethereum mainnet / fork block 25,323,328 / Jun 2026 |
| Vulnerable contract | Thetanuts index USDC PUT vault — 0xC2C3AE0a7b405058558C9b4a63b373486CB86Ac7 |
| Victim / pool | The index vault itself + its component sub-vaults (BTC/ETH/AVAX/BNB/MATIC-USD), whose shares back the index |
| Attacker | 0x30498e4466789E534c72e03B52A16c978655b41e |
| Attacker contract | 0x0f9daa9e0adced4e64578b2e131930dde54e492e (deployed in-trace at 0xa589c5342068B0C1fEFd44d3c95354427502AC91) |
| Attack tx | 0xbba9f138fe39503bfd1aa62932dbd6ab35d37d23d48e4b7bf2988a9d5dc39fec |
| Loss | 105,471.50 USDC drained (plus residual AVAX/BNB/MATIC component-vault shares forwarded to the profit receiver) |
| Bug class | vuln/arithmetic/rounding · vuln/arithmetic/precision-loss |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-Thetanuts_exp/Thetanuts_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-Thetanuts_exp" (rewrite)

1. The Thetanuts index vault is an "index of vaults": one index share is backed by a pro-rata basket of *component vault* shares (BTC-USD, ETH-USD, AVAX-USD, BNB-USD, MATIC-USD). claim(amount) burns index shares and hands the caller the corresponding basket; mint(amount) does the inverse — it pulls the pro-rata basket from the caller via transferFrom and credits amount new index shares. 2. The fatal flaw is that mint(amount) computes each component's required deposit as amount * componentBalance / totalSupply with integer division and no round-up / no zero-check. When totalSupply is large relative to amount, that quotient truncates to 0, so mint() pulls 0 of every component yet still mints amount brand-new index shares. 3. The attacker flash-loaned the vault's *entire* circulating index supply from Aave — 153,054,600,569 shares (the aToken held 153,054,600,572, the attacker left a residual of 3) (output.txt:1625-1627) — and claim()ed it, burning the whole supply and pulling the entire component basket into the attack contract (output.txt:1640-1641). 4. After the claim, totalSupply co

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-Thetanuts_exp`: loss 105,471.50 USDC drained (plus residual AVAX/BNB/MATIC component-vault shares forwarded to the profit receiver); date Ethereum mainnet / fork block 25,323,328 / Jun 2026.
- Registry classes: `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
