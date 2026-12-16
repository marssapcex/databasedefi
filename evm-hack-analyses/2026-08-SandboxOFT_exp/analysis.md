# 2026-08 — SandboxOFT: The Sandbox SAND OFT — approveAndCall hijacks LayerZero delegate and mints unbacked SAND

**Incident summary:** OFTSand.approveAndCall(target, amount, data) does target.call{value: msg.value}(data) with msg.sender == the token. Its only guard is doFirstParamEqualsAddress(data, _msgSender()) — the first 32-byte word of data must equal the caller. That stops spending someone else's approval. It does not stop calling any function on any contract as the token. The token is the LayerZero OApp. Attacker: 1. approveAndCall(Endpoint, 0, setDelegate(attacker)) — first param is the attacker, guard passes, Endpoint records the attacker as SAND's delegate (normally onlyOwner). 2. As delegate, Endpoint.setConfig(OFTSand, ReceiveUln302, UlnConfig{requiredDVNs:[attacker]}). 3. As that DVN, verify + commitVerification a forged inbound packet (srcEid 30101 = Ethereum). Peer check passes because SAND OFT is deployed at the same address on Ethereum and Base. 4. Endpoint.lzReceive → OFTSand._credit → bare _mint. 10,000,000 SAND (amountSD 1e13 * decimalConversionRate 1e12). No key/admin compromise. Every step is a public call. setDelegate(address)'s first ABI word is an address. Passing setDelegate(attacker) satis

**Loss: This tx mints 10,000,000 unbacked SAND. Campaign: ~$49B face value across 400+ txs; ~$670k realized.** Bug class: **vuln/access-control/missing-auth · vuln/bridge/message-spoofing · vuln/input-validation/missing**.

| Field | Value |
|---|---|
| Date | Base / fork 50,289,411 / 2026-08-21 |
| Chain / block | Base / fork 50,289,411 / 2026-08-21 |
| Vulnerable contract | OFTSand (SAND OFT on Base) — 0xac531Eb26Ca1d21b85126De8FB87E80E09002DcF |
| Attacker | 0x638Ccb18370eE228378a565c1d4D0F9620d7F296 (tx.origin + mint recipient) |
| Attacker contract | 0xd7Cb71EE00a812FC22ACcfE08A2f59A5Add2f6Ca (CREATE'd this tx; becomes delegate + DVN) |
| Attack tx | 0x76ed03844ff61520a0fb99278f92f2f1453b24ccbacd20b91131703e4a56a446 (Base block 50,289,412) |
| Loss | This tx mints 10,000,000 unbacked SAND. Campaign: ~$49B face value across 400+ txs; ~$670k realized |
| Bug class | vuln/access-control/missing-auth · vuln/bridge/message-spoofing · vuln/input-validation/missing |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-SandboxOFT_exp/SandboxOFT_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-SandboxOFT_exp" (rewrite)

OFTSand.approveAndCall(target, amount, data) does target.call{value: msg.value}(data) with msg.sender == the token. Its only guard is doFirstParamEqualsAddress(data, _msgSender()) — the first 32-byte word of data must equal the caller. That stops spending someone else's approval. It does not stop calling any function on any contract as the token. The token is the LayerZero OApp. Attacker: 1. approveAndCall(Endpoint, 0, setDelegate(attacker)) — first param is the attacker, guard passes, Endpoint records the attacker as SAND's delegate (normally onlyOwner). 2. As delegate, Endpoint.setConfig(OFTSand, ReceiveUln302, UlnConfig{requiredDVNs:[attacker]}). 3. As that DVN, verify + commitVerification a forged inbound packet (srcEid 30101 = Ethereum). Peer check passes because SAND OFT is deployed at the same address on Ethereum and Base. 4. Endpoint.lzReceive → OFTSand._credit → bare _mint. 10,000,000 SAND (amountSD 1e13 * decimalConversionRate 1e12). No key/admin compromise. Every step is a public call. setDelegate(address)'s first ABI word is an address. Passing setDelegate(attacker) satis

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-SandboxOFT_exp`: loss This tx mints 10,000,000 unbacked SAND. Campaign: ~$49B face value across 400+ txs; ~$670k realized; date Base / fork 50,289,411 / 2026-08-21.
- Registry classes: `vuln/access-control/missing-auth · vuln/bridge/message-spoofing · vuln/input-validation/missing`.
