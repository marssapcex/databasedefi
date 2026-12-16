# 2026-05 — AdsharesBridge: Adshares Bridge Exploit — Compromised Minter Key Fabricates Cross-Chain Mints

**Incident summary:** WrappedADS is the Ethereum side of the Adshares cross-chain bridge. The native ADS chain is supposed to be the source of truth: a user locks ADS natively, an off-chain relayer (the minter) observes that deposit and calls wrapTo(recipient, amount, from, txid) on Ethereum to mint the matching wADS. The fatal design choice is that wrapTo() does not verify the native deposit at all. The only check applied to the bridge inputs is _checksumCheck(from) — a CRC-16 over the native-address bytes (WrappedADS.sol:1101-1112) — which the caller can satisfy trivially because the checksum is computed from the address itself. There is no Merkle proof, no signature over the native transaction, no light-client attestation, no oracle. The txid and from parameters are pure event-logging metadata; the contract mints regardless of whether the deposit ever happened. That means the entire security of the mint reduces to "do you hold the minter key?". When the minter EOA 0xF54aF6…1414 was compromised, the attacker simply called wrapTo() three times with fabricated native-chain addresses and transaction IDs, d

**Loss: ~$628K — 1,199,999.81 wADS minted from nothing (3 fake "wrap" mints).** Bug class: **vuln/access-control/secret-exposure · vuln/bridge/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,102,963 / 2026-05-15 (block ts 1778877131 UTC) |
| Chain / block | Ethereum mainnet / 25,102,963 / 2026-05-15 (block ts 1778877131 UTC) |
| Vulnerable contract | WrappedADS (ADS) — 0xcfcEcFe2bD2FED07A9145222E8a7ad9Cf1Ccd22A |
| Victim / pool | The wADS bridge itself — every honest wADS holder is diluted; redemption pressure falls on the bridge's native-chain ADS reserves |
| Attacker | 0xF54aF6D4d18C8d61F504E530C127eaa05E011414 (the legitimate bridge minter; its key was stolen) |
| Attacker contract | N/A — calls came directly from the compromised minter EOA |
| Attack tx | 0x8844…8789 |
| Loss | ~$628K — 1,199,999.81 wADS minted from nothing (3 fake "wrap" mints) |
| Bug class | vuln/access-control/secret-exposure · vuln/bridge/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-AdsharesBridge_exp/AdsharesBridge_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-AdsharesBridge_exp" (rewrite)

WrappedADS is the Ethereum side of the Adshares cross-chain bridge. The native ADS chain is supposed to be the source of truth: a user locks ADS natively, an off-chain relayer (the minter) observes that deposit and calls wrapTo(recipient, amount, from, txid) on Ethereum to mint the matching wADS. The fatal design choice is that wrapTo() does not verify the native deposit at all. The only check applied to the bridge inputs is _checksumCheck(from) — a CRC-16 over the native-address bytes (WrappedADS.sol:1101-1112) — which the caller can satisfy trivially because the checksum is computed from the address itself. There is no Merkle proof, no signature over the native transaction, no light-client attestation, no oracle. The txid and from parameters are pure event-logging metadata; the contract mints regardless of whether the deposit ever happened. That means the entire security of the mint reduces to "do you hold the minter key?". When the minter EOA 0xF54aF6…1414 was compromised, the attacker simply called wrapTo() three times with fabricated native-chain addresses and transaction IDs, d

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-AdsharesBridge_exp`: loss ~$628K — 1,199,999.81 wADS minted from nothing (3 fake "wrap" mints); date Ethereum mainnet / 25,102,963 / 2026-05-15 (block ts 1778877131 UTC).
- Registry classes: `vuln/access-control/secret-exposure · vuln/bridge/missing-validation`.
