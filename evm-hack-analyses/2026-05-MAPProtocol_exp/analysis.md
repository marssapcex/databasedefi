# 2026-05 — MAPProtocol: MAP Protocol Exploit — Unverified retryMessageIn Forges a Cross-Chain Message to Mint 1e33 MAPO

**Incident summary:** MAP Protocol's OmniService bridge (MOSV3) accepts inbound cross-chain messages through messageIn(...), which is gated by a light-client proof (lightNode.verifyProofDataWithCache). Messages that pass verification but whose downstream execution *fails* are stored so they can be re-attempted later through a separate retryMessageIn(...) entry point. In the exploited implementation, retryMessageIn did not bind the retried payload to any previously-stored, previously-verified message. It took the attacker's raw _retryMessage bytes, decoded them straight into a MessageInEvent, and forwarded them to the internal executor _transferIn(...) — which calls mapoExecute(...) on the destination contract. No light-client proof, no "was this message ever stored?" check. The destination contract here is the MAPO token itself. Its mapoExecute only checks that (a) the caller is the trusted bridge (mos) and (b) the fromAddress equals the trusted relay address for the claimed source chain. The attacker satisfied *both* simply by routing through the bridge and by copying the publicly-known trusted relay add

**Loss: ~$180K — 1,000,000,000,000,000 MAPO (1e15 MAPO = 1e33 wei) minted out of thin air to the attacker.** Bug class: **vuln/bridge/missing-validation · vuln/bridge/replay · vuln/access-control/missing-auth**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,137,571 / 2026-05-20 16:13:47 UTC |
| Chain / block | Ethereum mainnet / 25,137,571 / 2026-05-20 16:13:47 UTC |
| Vulnerable contract | MAP OmniService/MOSV3 bridge — proxy 0x0000317Bec33Af037b5fAb2028f52d14658F6A56, live impl at block 0x92FeaDa957bbeb17868F9F59Aed548e50191283D (unverified) |
| Victim / pool | MAPO / MORC20PermitToken — 0x66D79B8f60ec93Bfce0b56F5Ac14A2714E509a99 |
| Attacker | 0x40592025392BD7d7463711c6E82Ed34241B64279 |
| Attacker contract | 0x2475396A308861559EF30dc46aad6136367a1C30 |
| Attack tx | 0x31e56b4737649e0acdb0ebb4eca44d16aeca25f60c022cbde85f092bde27664a |
| Loss | ~$180K — 1,000,000,000,000,000 MAPO (1e15 MAPO = 1e33 wei) minted out of thin air to the attacker |
| Bug class | vuln/bridge/missing-validation · vuln/bridge/replay · vuln/access-control/missing-auth |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-MAPProtocol_exp/MAPProtocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-MAPProtocol_exp" (rewrite)

MAP Protocol's OmniService bridge (MOSV3) accepts inbound cross-chain messages through messageIn(...), which is gated by a light-client proof (lightNode.verifyProofDataWithCache). Messages that pass verification but whose downstream execution *fails* are stored so they can be re-attempted later through a separate retryMessageIn(...) entry point. In the exploited implementation, retryMessageIn did not bind the retried payload to any previously-stored, previously-verified message. It took the attacker's raw _retryMessage bytes, decoded them straight into a MessageInEvent, and forwarded them to the internal executor _transferIn(...) — which calls mapoExecute(...) on the destination contract. No light-client proof, no "was this message ever stored?" check. The destination contract here is the MAPO token itself. Its mapoExecute only checks that (a) the caller is the trusted bridge (mos) and (b) the fromAddress equals the trusted relay address for the claimed source chain. The attacker satisfied *both* simply by routing through the bridge and by copying the publicly-known trusted relay add

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-MAPProtocol_exp`: loss ~$180K — 1,000,000,000,000,000 MAPO (1e15 MAPO = 1e33 wei) minted out of thin air to the attacker; date Ethereum mainnet / 25,137,571 / 2026-05-20 16:13:47 UTC.
- Registry classes: `vuln/bridge/missing-validation · vuln/bridge/replay · vuln/access-control/missing-auth`.
