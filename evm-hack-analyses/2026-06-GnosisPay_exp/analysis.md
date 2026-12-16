# 2026-06 — GnosisPay: <!-- non-defihacklabs -->

**Incident summary:** 1. Gnosis Pay card accounts are Safe smart accounts with Zodiac Roles + Delay modules. Outgoing non-card transfers queue in Delay for a short cooldown (txCooldown = 180 on the victim instance) before executeNextTx. 2. Delay.execTransactionFromModule is gated by moduleOnly. If msg.sender is not an enabled module, auth falls back to moduleTxSignedBy(), which parses trailing r,s,v + salt from the entire msg.data (including bytes beyond the ABI-decoded arguments). 3. With v == 0, r is treated as an EIP-1271 contract signer. The attacker sets r to a Biconomy Safe that is already enabled as a module on the Delay, and nests a second signature pointing at an attacker contract that reverts with data beginning 0x1626ba7e (the EIP-1271 magic value). 4. _isValidContractSignature does staticcall but discards the success flag and only checks bytes4(returnData) == 0x1626ba7e. Revert data is still returned to the caller → the forged path is accepted. 5. The queued action is a MultiSend (operation = DelegateCall) that transfers the Safe’s EURe + GNO to the attacker. After cooldown, executeNextTx is p

**Loss: ~$265K across many Gnosis Pay Safes (CertiK; later public posts cite higher totals — reconcile on-chain).** Bug class: **vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Gnosis Chain (chainId 100) / fork 46468497 / 2026-06-01 |
| Chain / block | Gnosis Chain (chainId 100) / fork 46468497 / 2026-06-01 |
| Vulnerable contract | Zodiac Delay v1.1.0 EIP-1167 clones; impl 0x4A97E65188A950Dd4b0f21F9b5434dAeE0BBF9f5 |
| Victim / pool | 0xB0ca54ac663b96f526996bB6594b5B5648142673 (avatar Safe below) |
| Attacker | 0x81BA8A2b895D30280bca199C2Ff75f3F058d4C6c (“Gnosis Pay Exploiter 2”) |
| Loss | ~$265K across many Gnosis Pay Safes (CertiK; later public posts cite higher totals — reconcile on-chain) |
| Bug class | vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-GnosisPay_exp/GnosisPay_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-GnosisPay_exp" (rewrite)

1. Gnosis Pay card accounts are Safe smart accounts with Zodiac Roles + Delay modules. Outgoing non-card transfers queue in Delay for a short cooldown (txCooldown = 180 on the victim instance) before executeNextTx. 2. Delay.execTransactionFromModule is gated by moduleOnly. If msg.sender is not an enabled module, auth falls back to moduleTxSignedBy(), which parses trailing r,s,v + salt from the entire msg.data (including bytes beyond the ABI-decoded arguments). 3. With v == 0, r is treated as an EIP-1271 contract signer. The attacker sets r to a Biconomy Safe that is already enabled as a module on the Delay, and nests a second signature pointing at an attacker contract that reverts with data beginning 0x1626ba7e (the EIP-1271 magic value). 4. _isValidContractSignature does staticcall but discards the success flag and only checks bytes4(returnData) == 0x1626ba7e. Revert data is still returned to the caller → the forged path is accepted. 5. The queued action is a MultiSend (operation = DelegateCall) that transfers the Safe’s EURe + GNO to the attacker. After cooldown, executeNextTx is p

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-GnosisPay_exp`: loss ~$265K across many Gnosis Pay Safes (CertiK; later public posts cite higher totals — reconcile on-chain); date Gnosis Chain (chainId 100) / fork 46468497 / 2026-06-01.
- Registry classes: `vuln/auth/signature-validation · vuln/access-control/broken-logic · vuln/logic/missing-check`.
