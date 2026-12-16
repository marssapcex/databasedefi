# 2026-05 — TrustedVolumes: TrustedVolumes Exploit — Permissionless Signer Registration + Wrong-Key Authorization Drains an RFQ Settlement Proxy

**Incident summary:** TrustedVolumes runs an RFQ (request-for-quote) settlement proxy. A signed order says: a *maker* gives makerAmount of makerAsset, a *taker* gives takerAmount of takerAsset. The maker is the party whose funds physically move — the proxy pulls makerAsset out of order.maker via that maker's standing ERC20 approval to the proxy. To authorize this, the order must be signed by the maker, or by a key the maker has delegated to via an *"allowed order signer"* registry. Two design flaws compose into a total drain: - Bug #1 — permissionless signer registration. registerAllowedOrderSigner(address signer, bool allowed) (selector 0xea7faa61) has zero access control. It writes _allowedOrderSigner[msg.sender][signer] = allowed. Anyone can register any EOA as a valid signer *for their own address*. - Bug #2 — authorization keyed on the wrong party. The fill function (selector 0x4112e1c2) recovers the order signer with ecrecover, then checks authorization as _allowedOrderSigner[order.taker][recoveredSigner] — using the taker (an attacker-controlled order field) as the lookup key instead of order.maker

**Loss: ~$5.87M USD — 1,291.16 WETH + 206,282.45 USDT + 16.939 WBTC + 1,268,771.49 USDC drained from the victim resolver.** Bug class: **vuln/access-control/missing-auth · vuln/access-control/fake-account-substitution · vuln/auth/signature-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,039,670 (tx index 8) / May 7, 2026 |
| Chain / block | Ethereum mainnet / 25,039,670 (tx index 8) / May 7, 2026 |
| Vulnerable contract | TrustedVolumes RFQ settlement proxy — 0xeEeEEe53033F7227d488ae83a27Bc9A9D5051756 (UNVERIFIED) → delegatecalls implementation 0x88eb28009351Fb414A5746F5d8CA91cdc02760d8 (UNVERIFIED) |
| Victim / pool | 0x9bA0CF1588E1DFA905eC948F7FE5104dD40EDa31 — granted unlimited ERC20 approval to the proxy |
| Attacker | 0xC3EBDdEa4f69df717a8f5c89e7cF20C1c0389100 |
| Attacker contract | 0xd4d5DB5EC65272b26F756712247281515f211e95 |
| Attack tx | 0xc5c61b3ac39d854773b9dc34bd0cdbc8b5bbf75f18551802a0b5881fcb990513 |
| Loss | ~$5.87M USD — 1,291.16 WETH + 206,282.45 USDT + 16.939 WBTC + 1,268,771.49 USDC drained from the victim resolver |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/fake-account-substitution · vuln/auth/signature-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-TrustedVolumes_exp/TrustedVolumes_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-TrustedVolumes_exp" (rewrite)

TrustedVolumes runs an RFQ (request-for-quote) settlement proxy. A signed order says: a *maker* gives makerAmount of makerAsset, a *taker* gives takerAmount of takerAsset. The maker is the party whose funds physically move — the proxy pulls makerAsset out of order.maker via that maker's standing ERC20 approval to the proxy. To authorize this, the order must be signed by the maker, or by a key the maker has delegated to via an *"allowed order signer"* registry. Two design flaws compose into a total drain: - Bug #1 — permissionless signer registration. registerAllowedOrderSigner(address signer, bool allowed) (selector 0xea7faa61) has zero access control. It writes _allowedOrderSigner[msg.sender][signer] = allowed. Anyone can register any EOA as a valid signer *for their own address*. - Bug #2 — authorization keyed on the wrong party. The fill function (selector 0x4112e1c2) recovers the order signer with ecrecover, then checks authorization as _allowedOrderSigner[order.taker][recoveredSigner] — using the taker (an attacker-controlled order field) as the lookup key instead of order.maker

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-TrustedVolumes_exp`: loss ~$5.87M USD — 1,291.16 WETH + 206,282.45 USDT + 16.939 WBTC + 1,268,771.49 USDC drained from the victim resolver; date Ethereum mainnet / 25,039,670 (tx index 8) / May 7, 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/fake-account-substitution · vuln/auth/signature-validation`.
