# 2026-03 — ATMBlindBox: ATM BlindBox predictable fallback RNG — attacker evaluates settlement seed before calling settle

**Incident summary:** BlindBox is a binary odd/even betting game attached to the ATM token. A user burns ATM to the 0x…dEaD address, the entry hook onBlindBoxEntry records a bet with the user's parity (even/odd derived from the last digit of the bet amount) and the block number, and the bet is settled later by settle(betId). The settlement seed is supposed to come from blockhash(bet.blockNum + 2) — a value the bettor cannot know at entry time. The fatal flaw is in _trySettle (contracts_BlindBoxV2.sol:115-123). Once bet.blockNum + 2 is older than 256 blocks, the EVM BLOCKHASH opcode returns bytes32(0) and the contract switches to a fallback seed: All three of those inputs are known to the caller at the moment they submit settle. There is no commitment, no keeper, and settle is callable by anyone for any open bet. An attacker simply waits until the target blockhash has expired (≥256 blocks after bet.blockNum + 2), reads block.prevrandao and block.timestamp from the pending block, computes keccak256(...) off-chain, checks whether resultParity == bet.oddDigit, and only broadcasts settle when it is a guarantee

**Loss: ~13,000,000 ATM (~$99,000) reported; single attacker bet realized 285,000 ATM net profit per PoC reproduction output.txt:1718.** Bug class: **vuln/logic/incorrect-state-transition · vuln/oracle/missing-validation · vuln/oracle/spot-price**.

| Field | Value |
|---|---|
| Date | BNB Smart Chain / fork block 87,517,071 / March 2026 |
| Chain / block | BNB Smart Chain / fork block 87,517,071 / March 2026 |
| Vulnerable contract | BlindBox (ATM BlindBox) — 0x1F8336aEF584795E282FECe8DE356BaBD7734c59 |
| Attacker | 0x3f9Bd963641e969Fc0c9Ddf1c67e210e84915b7D |
| Attacker contract | 0x9C1819640201f223596FaD4F6401900B4B732eeA |
| Attack tx | 0xb74a572967ce997afa5920811e6a9dc8b82a6e41ee31fa4d1a24a85aec89e342 |
| Loss | ~13,000,000 ATM (~$99,000) reported; single attacker bet realized 285,000 ATM net profit per PoC reproduction output.txt:1718 |
| Bug class | vuln/logic/incorrect-state-transition · vuln/oracle/missing-validation · vuln/oracle/spot-price |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-ATMBlindBox_exp/ATMBlindBox_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-ATMBlindBox_exp" (rewrite)

BlindBox is a binary odd/even betting game attached to the ATM token. A user burns ATM to the 0x…dEaD address, the entry hook onBlindBoxEntry records a bet with the user's parity (even/odd derived from the last digit of the bet amount) and the block number, and the bet is settled later by settle(betId). The settlement seed is supposed to come from blockhash(bet.blockNum + 2) — a value the bettor cannot know at entry time. The fatal flaw is in _trySettle (contracts_BlindBoxV2.sol:115-123). Once bet.blockNum + 2 is older than 256 blocks, the EVM BLOCKHASH opcode returns bytes32(0) and the contract switches to a fallback seed: All three of those inputs are known to the caller at the moment they submit settle. There is no commitment, no keeper, and settle is callable by anyone for any open bet. An attacker simply waits until the target blockhash has expired (≥256 blocks after bet.blockNum + 2), reads block.prevrandao and block.timestamp from the pending block, computes keccak256(...) off-chain, checks whether resultParity == bet.oddDigit, and only broadcasts settle when it is a guarantee

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-ATMBlindBox_exp`: loss ~13,000,000 ATM (~$99,000) reported; single attacker bet realized 285,000 ATM net profit per PoC reproduction output.txt:1718; date BNB Smart Chain / fork block 87,517,071 / March 2026.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/oracle/missing-validation · vuln/oracle/spot-price`.
