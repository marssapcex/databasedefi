# 2026-07 — Sodium: Sodium Smart Wallet Exploit — ERC-4337 Session-Key Validation Bypass / EntryPoint Gas-Deposit Griefing

**Incident summary:** Sodium is an ERC-4337 smart-contract wallet ("ZK/MPC" marketed) built on a Gnosis-Safe-style architecture: every user gets a minimal proxy that delegatecalls a single shared implementation (0xb5BC46…). One of the wallet's authorization paths, executeWithSodiumAuthSession, is meant to let a user add a temporary session key by presenting an _authProof signed by Sodium's off-chain MPC/ZK network. The bug: the ERC-4337 validation phase (_validateSignature) never checks that proof. It only checks that the caller-supplied sessionKey equals a caller-supplied signer, and that signer can be *any contract the attacker deploys* — because Sodium's signature scheme lets the caller pick an arbitrary "signer" address and validate it via EIP-1271 (SignatureChecker.isValidSignatureNow). An attacker who deploys a trivial contract whose isValidSignature always returns the EIP-1271 magic value can name that contract as both signer and sessionKey — the check sessionKey == signer is then a tautology the attacker controls completely, and isSafe defaults to true whenever the wallet has never configured a re

**Loss: ~11.76 ETH (~$21,200), drained from 300+ Sodium smart-wallet accounts in a single transaction.** Bug class: **vuln/access-control/missing-auth · vuln/auth/signature-validation · vuln/access-control/broken-logic**.

| Field | Value |
|---|---|
| Date | Arbitrum One (chainId 42161) / block 483,046,805 / 2026-07-12 |
| Chain / block | Arbitrum One (chainId 42161) / block 483,046,805 / 2026-07-12 |
| Vulnerable contract | Sodium wallet implementation (master copy, delegatecall-shared by every deployed Sodium proxy) — 0xb5BC46dF04dEe31D219E7664122e29EEd9506b8b |
| Victim / pool | 300+ individual Sodium smart-wallet proxies, e.g. 0x65DE72bD…3204 and 0x9Ba99e76…5236 — each a minimal proxy whose storage slot keyed by its own address points at the shared implementation above |
| Attacker | 0x7bD736631Afbe1d3795a94F60574f7fA0aE89347 |
| Attacker contract | 0xdDf10e090791369024Cfa51C3dF1192bfeda3EAe — deployed and self-destructed within the same transaction; the entire attack runs inside its constructor |
| Attack tx | 0x738995176c3bbd22f8deabd7a1e6b89a044231781b39aa2f350897535e6d7bc1 — a CREATE tx (to is empty); 23,452,446 gas used; 300 UserOperationEvent logs |
| Loss | ~11.76 ETH (~$21,200), drained from 300+ Sodium smart-wallet accounts in a single transaction |
| Bug class | vuln/access-control/missing-auth · vuln/auth/signature-validation · vuln/access-control/broken-logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-Sodium_exp/Sodium_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-Sodium_exp" (rewrite)

Sodium is an ERC-4337 smart-contract wallet ("ZK/MPC" marketed) built on a Gnosis-Safe-style architecture: every user gets a minimal proxy that delegatecalls a single shared implementation (0xb5BC46…). One of the wallet's authorization paths, executeWithSodiumAuthSession, is meant to let a user add a temporary session key by presenting an _authProof signed by Sodium's off-chain MPC/ZK network. The bug: the ERC-4337 validation phase (_validateSignature) never checks that proof. It only checks that the caller-supplied sessionKey equals a caller-supplied signer, and that signer can be *any contract the attacker deploys* — because Sodium's signature scheme lets the caller pick an arbitrary "signer" address and validate it via EIP-1271 (SignatureChecker.isValidSignatureNow). An attacker who deploys a trivial contract whose isValidSignature always returns the EIP-1271 magic value can name that contract as both signer and sessionKey — the check sessionKey == signer is then a tautology the attacker controls completely, and isSafe defaults to true whenever the wallet has never configured a re

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-Sodium_exp`: loss ~11.76 ETH (~$21,200), drained from 300+ Sodium smart-wallet accounts in a single transaction; date Arbitrum One (chainId 42161) / block 483,046,805 / 2026-07-12.
- Registry classes: `vuln/access-control/missing-auth · vuln/auth/signature-validation · vuln/access-control/broken-logic`.
