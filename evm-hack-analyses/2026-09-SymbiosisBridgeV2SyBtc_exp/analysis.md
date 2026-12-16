# 2026-09 — SymbiosisBridgeV2SyBtc: Symbiosis BridgeV2 — signed receive mints unbounded syBTC (BSC)

**Incident summary:** Symbiosis BridgeV2 treats an MPC signature as sufficient to mint synthetic BTC. receiveRequestV2Signed(callData, receiveSide, signature) checks SignatureChecker.isValidSignatureNow(mpc(), getRequestHash(...), signature) and then does _receiveSide.call(_callData) with no amount bound. The live payload is Synthesis.metaMintSyntheticTokenBTC with amount = 2^62 + 330, serial = 7923, to = the attacker EOA. Fabric mints that many 8-decimal syBTC and transfers them to to. The hash does not bind msg.sender, so any account that holds the signature can submit it before externalID / serial is consumed. The on-chain contracts never see a BTC inclusion proof or a max-mint ceiling. This PoC replays the BSC mint (the smart-contract bug). The later Ethereum Uni V4 dump of ~4.39 WBTC is the cash-out, not reproduced here. BridgeV2.sol (impl 0x291A42bD…): Synthesis.sol (impl 0x24f6f8Ee…): SyntFabric.synthesize is SyntERC20(_stoken).mint(_to, _amount) with no cap. Live inner values (from test/SymbiosisBridgeV2SyBtc_exp.sol): 1. MPC signature is the only mint gate. There is no on-chain amount ceiling, no

**Loss: Headline ~$336k realized (4.39 WBTC dumped on Ethereum Uni V4). This PoC reproduces the BSC-side unbounded syBTC mint: 4,611,686,018,427,388,234 raw units (8 decimals = 46,116,860,184.27388234 syBTC, 2^62 + 330) output.t.** Bug class: **vuln/bridge/missing-validation · vuln/logic/missing-validation · vuln/input-validation/missing · vuln/auth/signature-validation**.

| Field | Value |
|---|---|
| Date | BNB Chain / fork 121,198,121 / 2026-09 |
| Chain / block | BNB Chain / fork 121,198,121 / 2026-09 |
| Vulnerable contract | BridgeV2 proxy 0xb8f275fB…81A8 · impl 0x291A42bD…6608 · Synthesis proxy 0x6B1bbd30…bfaA · impl 0x24f6f8Ee…2dd9 · syBTC 0xA67c48F8…32c7 |
| Victim / pool | 0x1DfC1e32d75b3f4Cb2F2B1BCEcAD984E99eeba05 |
| Attacker | 0x025122b6…3Ba2 (fresh EOA beneficiary; live submitter was the relayer) |
| Attack tx | 0x9a2bc0ac…b959 (BSC block 121,198,122) |
| Loss | Headline ~$336k realized (4.39 WBTC dumped on Ethereum Uni V4). This PoC reproduces the BSC-side unbounded syBTC mint: 4,611,686,018,427,388,234 raw units (8 decimals = 46,116,860,184.27388234 syBTC, 2^62 + 330) output.txt |
| Bug class | vuln/bridge/missing-validation · vuln/logic/missing-validation · vuln/input-validation/missing · vuln/auth/signature-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-SymbiosisBridgeV2SyBtc_exp/SymbiosisBridgeV2SyBtc_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-SymbiosisBridgeV2SyBtc_exp" (rewrite)

Symbiosis BridgeV2 treats an MPC signature as sufficient to mint synthetic BTC. receiveRequestV2Signed(callData, receiveSide, signature) checks SignatureChecker.isValidSignatureNow(mpc(), getRequestHash(...), signature) and then does _receiveSide.call(_callData) with no amount bound. The live payload is Synthesis.metaMintSyntheticTokenBTC with amount = 2^62 + 330, serial = 7923, to = the attacker EOA. Fabric mints that many 8-decimal syBTC and transfers them to to. The hash does not bind msg.sender, so any account that holds the signature can submit it before externalID / serial is consumed. The on-chain contracts never see a BTC inclusion proof or a max-mint ceiling. This PoC replays the BSC mint (the smart-contract bug). The later Ethereum Uni V4 dump of ~4.39 WBTC is the cash-out, not reproduced here. BridgeV2.sol (impl 0x291A42bD…): Synthesis.sol (impl 0x24f6f8Ee…): SyntFabric.synthesize is SyntERC20(_stoken).mint(_to, _amount) with no cap. Live inner values (from test/SymbiosisBridgeV2SyBtc_exp.sol): 1. MPC signature is the only mint gate. There is no on-chain amount ceiling, no

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-SymbiosisBridgeV2SyBtc_exp`: loss Headline ~$336k realized (4.39 WBTC dumped on Ethereum Uni V4). This PoC reproduces the BSC-side unbounded syBTC mint: 4,611,686,018,427,388,234 raw units (8 decimals = 46,116,860,184.27388234 syBTC, 2^62 + 330) output.txt; date BNB Chain / fork 121,198,121 / 2026-09.
- Registry classes: `vuln/bridge/missing-validation · vuln/logic/missing-validation · vuln/input-validation/missing · vuln/auth/signature-validation`.
