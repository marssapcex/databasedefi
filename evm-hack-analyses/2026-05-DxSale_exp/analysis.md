# 2026-05 — DxSale: DxSale Liquidity-Locker Exploit — Stealthy Ownership Takeover + Privileged Drain (~$7.3M BNB)

**Incident summary:** DxSale's liquidity lockers are custodial: users send their LP tokens to a locker contract and trust the contract to refuse withdrawals until each user's timelock elapses. The locker inherits a trivial Ownable with an unrestricted transferOwnership(address) and an owner-only changeFees(uint256). The deployer's private key (or a key the deployer controlled) was used to hand locker ownership to the attacker, and the transfer was laundered through ~89 wallets over ~269 days to obscure the link. By the time of the fork block in this PoC, owner() is already the attacker and lockFees has already been set to an absurd 1e33 (1,000,000,000,000,000 BNB) — both observable on-chain. Once in control, the attacker drained the locked LP across 1,400+ positions and converted them to BNB (~$7.3M). The final mass-extraction transaction is an EIP-7702 type-4 transaction in which the attacker EOA delegated its code to a custom batch-drainer contract (0x74ad1ef1…) so a single externally-owned account could orchestrate many internal locker interactions per transaction. The PoC in this repo targets the lega

**Loss: ~$7.3M in BNB across 1,400+ locked LP positions (per public post-mortems).** Bug class: **vuln/access-control/centralization · vuln/access-control/missing-owner-check · vuln/accounting/stale-state-reentrant-withdrawal**.

| Field | Value |
|---|---|
| Date | BSC / 100,806,731 / May 27–28, 2026 |
| Chain / block | BSC / 100,806,731 / May 27–28, 2026 |
| Vulnerable contract | DxLockLPDep — DxSale Legacy LP locker — 0xEb3a9C56d963b971d320f889bE2fb8B59853e449 (verified, Solidity 0.6.12) |
| Victim / pool | 0xc7Fc793e685A1dc80f517E7EE903859F72BE0Aa8 — holds 10 locks; lock #0 = 15,473 Cake-LP (0xf51BF75d…900e0) locked until year 2100 |
| Attacker | 0xC4574DDEF299e7E563971e200433e592EeaaFA69 (became the locker owner) |
| Attacker contract | 0x74ad1ef17fbb3e494c31c72f7ec730a27fef0310 (unverified) |
| Attack tx | 0xe211904a8a40f653acd64ffc33a42429ef571c1e2da16976d07ac0f9a0bcc9c1 — type 4 (EIP-7702) |
| Loss | ~$7.3M in BNB across 1,400+ locked LP positions (per public post-mortems) |
| Bug class | vuln/access-control/centralization · vuln/access-control/missing-owner-check · vuln/accounting/stale-state-reentrant-withdrawal |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-DxSale_exp/DxSale_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-DxSale_exp" (rewrite)

DxSale's liquidity lockers are custodial: users send their LP tokens to a locker contract and trust the contract to refuse withdrawals until each user's timelock elapses. The locker inherits a trivial Ownable with an unrestricted transferOwnership(address) and an owner-only changeFees(uint256). The deployer's private key (or a key the deployer controlled) was used to hand locker ownership to the attacker, and the transfer was laundered through ~89 wallets over ~269 days to obscure the link. By the time of the fork block in this PoC, owner() is already the attacker and lockFees has already been set to an absurd 1e33 (1,000,000,000,000,000 BNB) — both observable on-chain. Once in control, the attacker drained the locked LP across 1,400+ positions and converted them to BNB (~$7.3M). The final mass-extraction transaction is an EIP-7702 type-4 transaction in which the attacker EOA delegated its code to a custom batch-drainer contract (0x74ad1ef1…) so a single externally-owned account could orchestrate many internal locker interactions per transaction. The PoC in this repo targets the lega

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-DxSale_exp`: loss ~$7.3M in BNB across 1,400+ locked LP positions (per public post-mortems); date BSC / 100,806,731 / May 27–28, 2026.
- Registry classes: `vuln/access-control/centralization · vuln/access-control/missing-owner-check · vuln/accounting/stale-state-reentrant-withdrawal`.
