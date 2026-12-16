# 2026-07 — LumiFinance: Lumi Finance (Sodium ERC-4337 account) — Signature-Bypass Drain

**Incident summary:** Sodium is Lumi Finance's ERC-4337 v0.6 smart-account wallet, and its owner check is forgeable: it trusts a signer address taken from the attacker-supplied UserOperation signature, then a soft ECDSA failure falls through to an ERC-1271 staticcall into that attacker contract. Because the attacker sets signer to a contract they control — one that returns the ERC-1271 magic value 0x1626ba7e for any input — the wallet accepts arbitrary UserOps as owner-authorized. The attacker pushed UserOps making ~50 victim Sodium accounts approve() them for max allowance (tx1), then transferFrom-drained every account (tx2), taking LUA, LUAUSD, USDC, USDC.e, USD₮0 and native ETH. Sodium is an ERC-4337 v0.6 smart account. Its _validateSignature calls checkValidSodiumSignature(hash, sig). For signature type 0x01 the account reads a 20-byte signer directly from the attacker-supplied signature blob ({0x01}{signer}{signatureBytes}) and passes it to OpenZeppelin: Because signer is attacker-controlled and is not the real owner: 1. ECDSA.tryRecover(hash, signatureBytes) returns (address(0)/wrong, RecoverError)

**Loss: Multi-asset drain across ~50 Sodium smart accounts (≈ $264k reported). This fork replay measures 44,444.42 LUA + 61,512.09 LUAUSD + 1.6018 ETH credited to the attacker EOA, plus USDC / USDC.e / USD₮0 forwarded to the att.** Bug class: **vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/input-validation/missing**.

| Field | Value |
|---|---|
| Date | Arbitrum One (chainId 42161) / fork block 483,389,833 / 2026-07-13 |
| Chain / block | Arbitrum One (chainId 42161) / fork block 483,389,833 / 2026-07-13 |
| Vulnerable contract | Sodium ERC-4337 v0.6 account implementation (verified) — 0xb5BC…6b8b; operations routed through EntryPoint v0.6 0x5FF1…2789 |
| Victim / pool | 0x0209d8FCB0C36399EB49E018a245C55fd37D16BD, 0xa57A32726eba2A57102d82e0859e373bc9e03e72 (~50 victims total in tx2) |
| Attacker | 0xCe1a…8d88 |
| Attacker contract | 0x5636…E8a1 (unverified, on-chain) |
| Attack tx | approvals 0x6306…6604 (block 483,389,834); drain 0x1cdb…b9f0 (block 483,390,113) |
| Loss | Multi-asset drain across ~50 Sodium smart accounts (≈ $264k reported). This fork replay measures 44,444.42 LUA + 61,512.09 LUAUSD + 1.6018 ETH credited to the attacker EOA, plus USDC / USDC.e / USD₮0 forwarded to the attack contract |
| Bug class | vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/input-validation/missing |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-LumiFinance_exp/2026-07-Lumi-Finance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-LumiFinance_exp" (rewrite)

Sodium is Lumi Finance's ERC-4337 v0.6 smart-account wallet, and its owner check is forgeable: it trusts a signer address taken from the attacker-supplied UserOperation signature, then a soft ECDSA failure falls through to an ERC-1271 staticcall into that attacker contract. Because the attacker sets signer to a contract they control — one that returns the ERC-1271 magic value 0x1626ba7e for any input — the wallet accepts arbitrary UserOps as owner-authorized. The attacker pushed UserOps making ~50 victim Sodium accounts approve() them for max allowance (tx1), then transferFrom-drained every account (tx2), taking LUA, LUAUSD, USDC, USDC.e, USD₮0 and native ETH. Sodium is an ERC-4337 v0.6 smart account. Its _validateSignature calls checkValidSodiumSignature(hash, sig). For signature type 0x01 the account reads a 20-byte signer directly from the attacker-supplied signature blob ({0x01}{signer}{signatureBytes}) and passes it to OpenZeppelin: Because signer is attacker-controlled and is not the real owner: 1. ECDSA.tryRecover(hash, signatureBytes) returns (address(0)/wrong, RecoverError)

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-LumiFinance_exp`: loss Multi-asset drain across ~50 Sodium smart accounts (≈ $264k reported). This fork replay measures 44,444.42 LUA + 61,512.09 LUAUSD + 1.6018 ETH credited to the attacker EOA, plus USDC / USDC.e / USD₮0 forwarded to the attack contract; date Arbitrum One (chainId 42161) / fork block 483,389,833 / 2026-07-13.
- Registry classes: `vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/input-validation/missing`.
