# 2026-06 — JaredFromSubway: <!-- non-defihacklabs -->

**Incident summary:** 1. Over weeks, an attacker deployed ~66 fake tokens / forged Uniswap-v2-style pairs and bait wrappers that looked like profitable sandwich / multi-hop arb opportunities to the bot’s automated strategy. 2. During baited hops the bot approved real WETH/USDC/USDT to untrusted child wrappers. Small baits often consumed allowance (looked normal). Large baits skipped transferFrom of the real token, minting path tokens on the forged pair instead — so the real-token allowance remained. 3. The bot never verified residual allowance and never revoked after the hop. 4. Final sweep (0x2be8704f…): caller → coordinator with calldata listing 66 children + victim bot. Children pull real balances via residual allowances to the profit recipient. 5. This PoC replays that historical coordinator calldata at block 25360695 and asserts exact multi-asset profit. Some firms (Blockaid et al.) frame this as not a classical protocol smart-contract bug and not key compromise / phishing — a counter-MEV honeypot that fed the bot fake arbitrage routes until residual approvals were large enough to sweep. Still in-sco

**Loss: CertiK ~4,424 ETH (~$7.5M) after stables → ETH conversion; other outlets cite ~$7.5–15M class.** Bug class: **vuln/logic/missing-allowance · vuln/dependency/unsafe-external-call · vuln/access-control/broken-logic · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 25360695 / ~2026-06-20 |
| Chain / block | 1,474.582523004994977792 WETH + 2,870,573.127680 USDC + 2,035,760.155871 USDT |
| Vulnerable contract | JaredFromSubway MEV bot 0x1f2F10D1C40777AE1Da742455c65828FF36Df387 |
| Victim / pool | Exact amount moved (sweep) |
| Attacker | 0x5aF38735B215b00aa7C9f93fEd7ee415CeCB36e1 |
| Loss | CertiK ~4,424 ETH (~$7.5M) after stables → ETH conversion; other outlets cite ~$7.5–15M class |
| Bug class | vuln/logic/missing-allowance · vuln/dependency/unsafe-external-call · vuln/access-control/broken-logic · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-JaredFromSubway_exp/JaredFromSubway_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-JaredFromSubway_exp" (rewrite)

1. Over weeks, an attacker deployed ~66 fake tokens / forged Uniswap-v2-style pairs and bait wrappers that looked like profitable sandwich / multi-hop arb opportunities to the bot’s automated strategy. 2. During baited hops the bot approved real WETH/USDC/USDT to untrusted child wrappers. Small baits often consumed allowance (looked normal). Large baits skipped transferFrom of the real token, minting path tokens on the forged pair instead — so the real-token allowance remained. 3. The bot never verified residual allowance and never revoked after the hop. 4. Final sweep (0x2be8704f…): caller → coordinator with calldata listing 66 children + victim bot. Children pull real balances via residual allowances to the profit recipient. 5. This PoC replays that historical coordinator calldata at block 25360695 and asserts exact multi-asset profit. Some firms (Blockaid et al.) frame this as not a classical protocol smart-contract bug and not key compromise / phishing — a counter-MEV honeypot that fed the bot fake arbitrage routes until residual approvals were large enough to sweep. Still in-sco

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-JaredFromSubway_exp`: loss CertiK ~4,424 ETH (~$7.5M) after stables → ETH conversion; other outlets cite ~$7.5–15M class; date Ethereum mainnet / fork 25360695 / ~2026-06-20.
- Registry classes: `vuln/logic/missing-allowance · vuln/dependency/unsafe-external-call · vuln/access-control/broken-logic · vuln/logic/missing-check`.
