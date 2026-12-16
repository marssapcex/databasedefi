# 2024-12 — FEG SmartBridge (ETH/BSC/Base): the unverified Wormhole relayer's `sourceAddress` allowlist is **updated from bridge message payloads whenever `user` equals a known admin** — send a message with `user=admin, sourceAddress=attackContract` to join the allowlist, then a second with a huge amount → `registerWithdraw` → `withdraw()`: ~$1M+ multi-chain (~96 ETH ETH, ~73 ETH Base, ~712 BNB BSC)

**Incident summary:** FEG used Wormhole messaging plus a custom relayer to move FEG between EVM chains; **SmartBridge** (`0x8d5c8d2856d518a5edc7473a3127341492b56243` on all chains) holds FEG and credits users after validated messages. It correctly gates registration (`registerWithdraw(...)`: `require(msg.sender == relayer, "not relayer")`, `balance[ad] += amount`) and `withdraw(...)` (`require(balance[msg.sender] > 0)`, `require(wd[withdrawID].user == msg.sender)`, then transfers). **The bug is upstream in the unverified relayer `0x3A3709b8c67270A84Fe96291B7E384044160C6b1`**: it maintained a `sourceAddress` allowlist but **updated that allowlist from bridge message payloads** when `user` equalled a known admin — with no proof the source was trusted (admin-field allowlist pollution). There is no binding between deposit proofs / burned inventory on the source chain and withdraw credits on the destination. The attacker (1) sends a Wormhole message with `user=admin` and `sourceAddress=attackContract` to join the allowlist, (2) sends a second message registering a huge withdraw balance, (3) calls `withdraw()`. Same pattern on Ethereum, BSC and Base.

Attack (Ethereum PoC forks at block **21,506,153**, **2024-12-29**, ETH tx `0x6c3cf48e…`, BSC tx `0x3de4f358…`, Base tx `0x60fd436d…`; attacker EOA `0xCB96ddE53F43035f7395D8DbdB652987F7630b3c`, ETH attack contract `0xEf7Bd1543bDAcAdD7e42822e3F15Dd0af0410fDa`; secondary PoC `testRelayerForgedRegister` pranks the relayer):
1. **message 01** (Base → BSC example): `sourceAddress=attack, user=admin, amount=0` → the relayer adds the attacker contract to the whitelist;
2. **message 02**: same source, `user=attack`, large `amount` → `registerWithdraw` credits the huge balance;
3. **withdraw** on the destination SmartBridge → dumps FEG for BNB. ETH PoC calls `withdraw(attack, 176)` with fee 838204870000001 wei and gains **57,532,022,461 FEG** (≈bridge inventory); **~$1M+ multi-chain** (~96 ETH on Ethereum, ~73 ETH Base, ~712 BNB after dump on BSC).

**Loss: ~$1M+ multi-chain.** Bug class: **cross-chain message validation: admin-field allowlist pollution**.

| Field | Value |
|---|---|
| Date | 2024-12-29 (ETH block **21,506,153**) |
| Chain / block | Ethereum (PoC), BSC, Base |
| Vulnerable contract | SmartBridge `0x8d5c8d2856d518a5edc7473a3127341492b56243` |
| Vulnerable relayer | `0x3A3709b8c67270A84Fe96291B7E384044160C6b1` (unverified) |
| Attacker | EOA `0xCB96ddE5…0b3c` / ETH contract `0xEf7Bd154…0fDa` |
| Attack tx | ETH `0x6c3cf48e…` · BSC `0x3de4f358…` · Base `0x60fd436d…` |
| Loss | **~$1M+ (~96 ETH · ~73 ETH · ~712 BNB)** |
| Bug class | Allowlist pollution via admin payload field |

## Sources (analysis articles)

1. **Registry write-up** (non-DeFiHackLabs) — `2024-12-FEGSmartBridge_exp/FEGSmartBridge_exp.md`, offline PoC (`_shared/run_poc.sh`) — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "FEGSmartBridge_exp" (rewrite)

Spoof Wormhole message with `user=admin` → relayer allowlists attacker source → second message registers huge balance → `withdraw()`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-FEGSmartBridge_exp` forks Ethereum at block **21,506,153**:

- PoC: `withdraw(attack, 176)`, fee 838204870000001 wei → **57,532,022,461 FEG** (~96 ETH / ~73 ETH Base / ~712 BNB BSC campaign).
- Registry notes: classes `vuln/bridge/message-spoofing · vuln/bridge/missing-validation · vuln/access-control/broken-logic`.
