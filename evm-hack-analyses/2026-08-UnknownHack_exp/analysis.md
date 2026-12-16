# 2026-08 — UnknownHack: The Sandbox SAND OFT (Base) — LayerZero Delegate Hijack via approveAndCall

**Incident summary:** The Sandbox's SAND OFT on Base inherited an old Sand token helper, approveAndCall(target, amount, data). It approves target and then does target.call{value: msg.value}(data) with msg.sender == the token. The only guard is "the first 32-byte word of data must equal the caller" — a check meant to stop spending someone else's allowance. It does not restrict *which contract* or *which function* the token is made to call. LayerZero EndpointV2's setDelegate(address) is intentionally callable by any OApp: it writes delegates[msg.sender] = _delegate. Calling it *through* approveAndCall makes msg.sender the OFT, so the attacker becomes the OFT's LayerZero delegate without passing OApp.setDelegate's onlyOwner. As delegate they set themselves as the sole required DVN, self-attest a forged inbound packet (srcEid 30101 = Ethereum; sender = the OFT itself, which is the configured peer because SAND OFT is deployed at the same address on ETH and Base), and Endpoint.lzReceive delivers it. OFTSand._credit is a bare _mint(to, amountLD). 10,000,000 unbacked SAND appear (output.txt:9, output.txt:73). Thi

**Loss: 10,000,000 SAND minted unbacked in this tx (10000000000000000000000000 wei, output.txt:9). Campaign printed ~$49B *face-value* SAND across 400+ txs (Blockaid) / ~14.9B SAND on two addresses (PeckShield); extractable valu.** Bug class: **vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/bridge/message-spoofing · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | Base (chainId 8453) / fork 50,289,411 / 22 Aug 2026 |
| Chain / block | Base (chainId 8453) / fork 50,289,411 / 22 Aug 2026 |
| Vulnerable contract | OFTSand (SAND OFT on Base) — 0xac531Eb26Ca1d21b85126De8FB87E80E09002DcF |
| Attacker | 0x638Ccb18370eE228378a565c1d4D0F9620d7F296 (mint recipient; already held 70M SAND at the fork) |
| Attacker contract | 0xd7Cb71EE00a812FC22ACcfE08A2f59A5Add2f6Ca (CREATE'd in the live tx; PoC deploys its own) |
| Attack tx | 0x76ed03844ff61520a0fb99278f92f2f1453b24ccbacd20b91131703e4a56a446 @ Base block 50289412 |
| Loss | 10,000,000 SAND minted unbacked in this tx (10000000000000000000000000 wei, output.txt:9). Campaign printed ~$49B *face-value* SAND across 400+ txs (Blockaid) / ~14.9B SAND on two addresses (PeckShield); extractable value was ~80 ETH / ~$0.67M because Base/BSC liquidity could not absorb the print |
| Bug class | vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/bridge/message-spoofing · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-UnknownHack_exp/UnknownHack_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-UnknownHack_exp" (rewrite)

The Sandbox's SAND OFT on Base inherited an old Sand token helper, approveAndCall(target, amount, data). It approves target and then does target.call{value: msg.value}(data) with msg.sender == the token. The only guard is "the first 32-byte word of data must equal the caller" — a check meant to stop spending someone else's allowance. It does not restrict *which contract* or *which function* the token is made to call. LayerZero EndpointV2's setDelegate(address) is intentionally callable by any OApp: it writes delegates[msg.sender] = _delegate. Calling it *through* approveAndCall makes msg.sender the OFT, so the attacker becomes the OFT's LayerZero delegate without passing OApp.setDelegate's onlyOwner. As delegate they set themselves as the sole required DVN, self-attest a forged inbound packet (srcEid 30101 = Ethereum; sender = the OFT itself, which is the configured peer because SAND OFT is deployed at the same address on ETH and Base), and Endpoint.lzReceive delivers it. OFTSand._credit is a bare _mint(to, amountLD). 10,000,000 unbacked SAND appear (output.txt:9, output.txt:73). Thi

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-UnknownHack_exp`: loss 10,000,000 SAND minted unbacked in this tx (10000000000000000000000000 wei, output.txt:9). Campaign printed ~$49B *face-value* SAND across 400+ txs (Blockaid) / ~14.9B SAND on two addresses (PeckShield); extractable value was ~80 ETH / ~$0.67M because Base/BSC liquidity could not absorb the print; date Base (chainId 8453) / fork 50,289,411 / 22 Aug 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/bridge/message-spoofing · vuln/logic/missing-validation`.
