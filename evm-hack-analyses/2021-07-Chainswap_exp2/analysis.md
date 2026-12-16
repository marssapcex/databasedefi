# 2021-07 — ChainSwap (BSC side): the same self-signed `receive()` mints 500,000 mapped tokens per call

**Incident summary:** This is the **BSC counterpart** of the same July 2021 ChainSwap bug described in `2021-07-Chainswap_exp1`. On the BSC side, the per-asset proxies point through the `MappingTokenFactory` (`0x302E5E2950AEc1f232a13F98772E4C0D4f3782E7`, which holds `minSignatures`, `autoQuotaRatio`, `autoQuotaPeriod` and resolves `productImplementations[name]`) at the `MappingToken` implementation, whose `receive()` **mints** `volume` new units to `to`. The signature check is again `require(signatory == signatures[i].signatory)` — self-referential, with no validator allow-list — and the quota helper `authQuotaOf` again saturates a fresh signer's quota to the cap because `lasttimeUpdateQuotaOf[signatory]` starts at 0. On **11 July 2021** the attacker (`0xEda5066780dE29D00dfb54581A707ef6F52D8113`, the same address that received tokens on Ethereum) called a BSC `MappingToken` proxy with `fromChainId=1`, `to=attacker`, `nonce=0`, `volume=500,000e18` and a single self-signed "signatory" — with the factory config at the time allowing it (reporting at the time said a cross-chain transfer needed **only one signature** instead of several, while other analyses found the factory's `authQuotaOf()` returned an effectively unlimited quota of ~10²² for any address). The same pattern was repeated across the mapped tokens. Together with the Ethereum txs, the incident cost **~$4M** (ChainSwap) / **$4.4M** (SphereX) / **~$8M** (press), affected **16–20 partner tokens**, and the bridge was frozen; ChainSwap compensated affected projects (e.g. Razor Network received 48,475 USDC against a 121,187 DAI loss).

| Field | Value |
|---|---|
| Date | 11 July 2021 |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **9,042,274** (the inline comment in the test says "fork mainnet at block 13125070" — stale copy-paste) |
| Vulnerable contract | `MappingToken` (`MappingBase.receive`) behind proxy `0x089165ac9a7Bf61833Da86268F34A01652543466` → impl `0xE92998F47118335BA33D1Eba87282584f53519b5`; Factory `MappingTokenFactory` `0x302E5E2950AEc1f232a13F98772E4C0D4f3782E7` (Solidity v0.6.12, optimizer 1, 200 runs) |
| Attacker EOA / `to` | `0xEda5066780dE29D00dfb54581A707ef6F52D8113` |
| Forged signatory (PoC) | `0xF1790Ac4900F761F677107de65CE6Ed65f952A7c` (attacker-chosen, self-signed) |
| Attack tx | `0x83b4adaf73ad34c5c53aa9b805579ed74bc1391c5297201e6457cde709dff723` |
| Loss | ~$4M (ChainSwap post-mortem), $4.4M (SphereX), ~$8M (press notional) across both chains; this PoC's single call = **500,000** mapped tokens; 16–20 partner tokens hit |
| Bug class | Forgeable signature set / self-authorizing validator — broken cross-chain mint authorization |

## Sources (analysis articles)

1. **ChainSwap team** — *ChainSwap Exploit 11 July 2021 Post-Mortem*, 12 July 2021 — <https://chain-swap.medium.com/chainswap-exploit-11-july-2021-post-mortem-6e4e346e5a32>
2. **Composable Security** — *6 security sins of Web3 bridges* (the `authQuotaOf` root-cause analysis) — <https://composable-security.com/blog/6-security-sins-of-web3-bridges/>
3. **Lossless** — *ChainSwap post-mortem: what happened and how Lossless could have prevented it*, 21 July 2021 — <https://losslessdefi.medium.com/chainswap-post-mortem-deep-dive-into-the-exploit-b5e7d2f58758>

> The sections below are full English rewrites of the articles (facts, figures and addresses preserved; wording is our own). The originals at the links above are the authoritative text. On-chain source notes come from the registry's extracted `Factory` source (which embeds `MappingBase` / `MappingToken`).

---

## 1. ChainSwap team — "ChainSwap Exploit 11 July 2021 Post-Mortem" (rewrite)

On **11 July 2021** the cross-chain bridge Chainswap was exploited, for a total loss of **20 assets** with a combined value of **$4 million**. The team prepared and executed a compensation plan agreed with the affected projects. The attacked contract code: `0x06c24002f43e3AF904EeEc581734EA3A7DbF355E`; attacker: `0xEda5066780dE29D00dfb54581A707ef6F52D8113`.

Investigating, the team found a bug in the **token cross-chain quota code**: the bridge quota is automatically increased by the signature node, meant to be more decentralised without manual control, but a logical flaw let invalid addresses that weren't whitelisted automatically increase the amount. The bridge went offline, mapping tokens were frozen, and the team communicated with affected projects. The ChainSwap contract had been sent to two audit companies before; before reopening, the code would go through major audits. Future development would be adjusted for maximum safety.

---

## 2. Composable Security — "6 security sins of Web3 bridges" (ChainSwap section, rewrite)

Bridges depend on off-chain operators with minting/unlocking power, giving three attack surfaces: WEB3 contracts, WEB2 relaying/verification infrastructure, and PEOPLE. ChainSwap is discussed under **authorization**. The M-of-N signature scheme is the normal protection; the abuse story here is calling `receive()` on the destination chain **without any prior `send()`** on the source. `receive()` runs `_decreaseAuthQuota`, which first auto-updates the quota via `authQuotaOf`:

- `quota` = 0, read from an uninitialised mapping key for a new address;
- `quotaCap` = the cap;
- `delta` = `quotaCap / periods × seconds since last update`.

With a last-update timestamp of 0, `now − 0` is huge, so `delta` is huge and gets clamped to `quotaCap` — "still a nice number for sending nothing." **Whenever a brand-new address calls `receive()`, it gets `quotaCap` tokens for free.** The article also flags ChainSwap's `_sendFrom` using `approve`/`transferFrom` with a caller-chosen `from` (the classic pattern whose later, related failure was Multichain's `permit` accepting WETH's non-reverting fallback).

---

## 3. Lossless — "ChainSwap post-mortem" (rewrite)

Lossless: the hack took place on **July 11, 2021**, draining **almost $8 million** and sending more than a dozen partner projects into a **99% plunge**. Affected tokens: **MATTER, BLANK, CORA, DAFI, NORD, ROOM, ORO, PERI, RAZOR, ROCKS, UMB, UFARM, UDO, VTX, WILD**, plus Chainswap's own **ASAP**. ChainSwap froze the BSC mapping-token addresses to filter hacker addresses and warned users they might see 0 balances until filtering and burning of the hacked ASAP in the hacker's wallet finished; the team said its contract, not user wallets, was hit. Lossless argued its wrapped-token protection would have frozen and returned roughly **$8,800,000** of the stolen assets and alerted white-hat monitoring.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-07-Chainswap_exp2` is a **calldata replay** of the real BSC attacker transaction at fork block **9,042,274**:

- The PoC builds a 1-element `Signature[]` (`signatory 0xF1790Ac4900F761F677107de65CE6Ed65f952A7c`, v=28) and calls the proxy `0x089165ac9a7Bf61833Da86268F34A01652543466` with `receive(1, 0xEda5066780dE29D00dfb54581A707ef6F52D8113, 0, 500_000_000_000_000_000_000_000, sigs)`.
- **Caveat (from the registry):** the same malformed signature string `"receive(uint256,address,uint256,uint256, Signature[])"` produces selector `0x6c648fca`; the trace shows `InitializableProductProxy` → `0x302E5E…` `productImplementations("MappingToken")` → `0xE92998F4…19b5` reverting with `EvmError: Revert`, and the test still shows `[PASS]` because it ignores the call's return value. The bug is established from the extracted source (in `Factory.sol`: self-referential `require(signatory == signatures[i].signatory)`; `authQuotaOf` clamping `now − 0` to `quotaCap`) and the historical BSC tx.
- Context numbers: `minSignatures = 3` in the Ethereum-side config (per the registry's `TokenMapped` extraction); contemporary reporting said the exploitable path required only **one** signature, and later analysis (SphereX, cited in secondary sources) found the verified proxy actually pointed at an unverified implementation deployed about a week before the attack whose `authQuotaOf()` returned ≈10²² for any address.
