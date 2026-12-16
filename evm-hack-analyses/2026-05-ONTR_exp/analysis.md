# 2026-05 — ONTR: <!-- non-defihacklabs -->

**Incident summary:** 1. ONTR ships a custom Ownable whose onlyOwner is: When ownership has been renounced (owner == 0), any caller is treated as owner. 2. Pre-attack owner() was address(0). 3. Attacker CREATE (nonce 0) constructor: - transferOwnership(this) — seize ownership - desertJasper(this, 1e30) — queue a hidden balance credit - glenFlash() → ashBud — balance[this] += 1e30 without bumping totalSupply - transfer(pair, 1e30) + swap → 49.4801 WETH to the EOA Two bugs compose: 1. Auth hole: onlyOwner succeeds for everyone after renounce. 2. Hidden mint: owner-gated desertJasper + public glenFlash/ashBud increases spendable balance without updating totalSupply or emitting a proper mint event from address(0) via the normal deltaPlume path. Either alone is dangerous; together they let an unprivileged CREATE drain the only liquid market (WETH/ONTR Pancake pair). Chain note. Early intake listed BSC. On-chain verification shows Ethereum: pair token0 is mainnet WETH 0xC02a…, factory is Pancake on ETH 0x1097053Fd2ea711dad45caCcc45EfF7548fCB362. Do not conflate with 2026-05-SEAToken_exp (different MetaSea proto

**Loss: 49.480100697512152261 WETH (exact wei: 49480100697512152261).** Bug class: **vuln/access-control/missing-owner-check · vuln/access-control/broken-logic · vuln/access-control/uninitialized-owner · vuln/logic/incorrect-state-transition**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 25193099 (attack in 25193100) / ~2026-05-29 |
| Chain / block | Ethereum mainnet / fork 25193099 (attack in 25193100) / ~2026-05-29 |
| Vulnerable contract | ONTR (OpenTrade) — 0xf074865358b0dd039beee075831f8a2ae6b1f3f3 |
| Victim / pool | 0xd46D89f4675bc96328fBDEB443842cdB5Fcd83FD (PancakeSwap V2 WETH/ONTR on Ethereum) |
| Attacker | 0xE806B37A9F965bd9D54AaDf9560C78957550b760 |
| Attacker contract | 0xD7A33e89aBC1Ac5b2497D9589c81784A2BC52491 (CREATE in attack tx, nonce 0) |
| Attack tx | 0x98f80eff… (entire drain in constructor) |
| Loss | 49.480100697512152261 WETH (exact wei: 49480100697512152261) |
| Bug class | vuln/access-control/missing-owner-check · vuln/access-control/broken-logic · vuln/access-control/uninitialized-owner · vuln/logic/incorrect-state-transition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-ONTR_exp/ONTR_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-ONTR_exp" (rewrite)

1. ONTR ships a custom Ownable whose onlyOwner is: When ownership has been renounced (owner == 0), any caller is treated as owner. 2. Pre-attack owner() was address(0). 3. Attacker CREATE (nonce 0) constructor: - transferOwnership(this) — seize ownership - desertJasper(this, 1e30) — queue a hidden balance credit - glenFlash() → ashBud — balance[this] += 1e30 without bumping totalSupply - transfer(pair, 1e30) + swap → 49.4801 WETH to the EOA Two bugs compose: 1. Auth hole: onlyOwner succeeds for everyone after renounce. 2. Hidden mint: owner-gated desertJasper + public glenFlash/ashBud increases spendable balance without updating totalSupply or emitting a proper mint event from address(0) via the normal deltaPlume path. Either alone is dangerous; together they let an unprivileged CREATE drain the only liquid market (WETH/ONTR Pancake pair). Chain note. Early intake listed BSC. On-chain verification shows Ethereum: pair token0 is mainnet WETH 0xC02a…, factory is Pancake on ETH 0x1097053Fd2ea711dad45caCcc45EfF7548fCB362. Do not conflate with 2026-05-SEAToken_exp (different MetaSea proto

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-ONTR_exp`: loss 49.480100697512152261 WETH (exact wei: 49480100697512152261); date Ethereum mainnet / fork 25193099 (attack in 25193100) / ~2026-05-29.
- Registry classes: `vuln/access-control/missing-owner-check · vuln/access-control/broken-logic · vuln/access-control/uninitialized-owner · vuln/logic/incorrect-state-transition`.
