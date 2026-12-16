# 2021-07 — ChainSwap (Ethereum side): `receive()` trusts a self-supplied signatory, and the quota gate gifts fresh signers 1% of supply

**Incident summary:** ChainSwap is a cross-chain bridge that issues **mapped tokens** — per-asset `InitializableProductProxy` contracts whose implementation is resolved via a central `Factory` (`productImplementations[name]`) — of type `TokenMapped` (where the real token lives: `receive()` transfers the real token out) or `MappingToken` (the synthetic side: `receive()` mints new tokens). The only gate on `MappingBase.receive(fromChainId, to, nonce, volume, signatures)` is a signature loop over the `signatures[]` supplied in calldata. Per the on-chain source, the loop recovers the signer with `ecrecover` and checks `require(signatory == signatures[i].signatory)` — i.e. it compares the recovered address **only against an address the caller supplied in the same struct**, with **no trusted-validator allow-list**. The remaining economic check, `_decreaseAuthQuota(signatory, volume)`, computes the signatory's quota; for a brand-new address `lasttimeUpdateQuotaOf[signatory] == 0`, so the "time elapsed" term is huge and `authQuotaOf` **saturates immediately at the cap** (1% of the token's total supply with the later config), giving a fresh signer a full mint allowance on first touch. An attacker can therefore generate `N ≥ minSignatures` (`3`) fresh keypairs, sign the EIP-712 `Receive` digest with each, and call `receive()` on any mapped-token proxy — releasing or minting `volume` to themselves. On **10–11 July 2021** this was done across **~16–20 bridged partner tokens** (Antimatter, Blank, Corra, Dafi, Nord Finance, Option Room, Oro, Peri, Razor Network, Rocks, Umbrella Network, Unifarm, Unido, Vortex, Wilder World, ChainSwap's own ASAP) on both Ethereum and BSC: ChainSwap's post-mortem says **~$4M**, SphereX **$4.4M**, contemporaneous reports **~$8M** (notional pre-crash value). The registry replays one Ethereum `receive()` call minting `19,392.28` units of one mapped token; four self-signed tuples are embedded. It was **ChainSwap's second breach in nine days** (2 July, ~$800k).

| Field | Value |
|---|---|
| Date | 10–11 July 2021 (Razor Network dates the start ≈ 20:00 UTC 10 July; ChainSwap's post-mortem 11 July) |
| Chain / block | Ethereum mainnet (this entry) and BNB Chain (see `2021-07-Chainswap_exp2`); registry PoC forks Ethereum at **12,751,487** |
| Vulnerable contract | `TokenMapped` / `MappingToken` (`MappingBase.receive`) — implementation `0xEc2c74C9e2457d328bc6216858280eA13e740E8a`; proxy hit by the PoC `0x7fe68FC06e1A870DcbeE0acAe8720396DC12FC86` (Solidity v0.6.12, optimizer 1, 200 runs) |
| Attacker EOA | `0x941a9E3B91E1cc015702B897C512D265fAE88A9c`; also `0xEda5066780dE29D00dfb54581A707ef6F52D8113` (the BSC-side `to` address) |
| Forged signatories (PoC) | `0x8C46b006D1c01739E8f71119AdB8c6084F739359`, `0x4F559d3c39C3F3d408aFBFB27C44B94badA8dEd5`, `0x6EA6D36d73cF8ccD629Fbc5704eE356144A89A06` |
| Attack tx | `0x5c5688a9f981a07ed509481352f12f22a4bd7cea46a932c6d6bbe67cca3c54be` |
| Loss | ~$4M (ChainSwap), $4.4M (SphereX), ~$8M (press/Lossless); ~16–20 partner tokens affected on Ethereum + BSC; this PoC's single call = 19,392.28 tokens |
| Bug class | Broken cross-chain mint authorization — self-referential signature check plus a quota function that auto-grants fresh addresses their full cap |

## Sources (analysis articles)

1. **ChainSwap team** — *ChainSwap Exploit 11 July 2021 Post-Mortem*, 12 July 2021 — <https://chain-swap.medium.com/chainswap-exploit-11-july-2021-post-mortem-6e4e346e5a32>
2. **Composable Security** — *6 security sins of Web3 bridges* (ChainSwap `authQuotaOf` / `_decreaseAuthQuota` analysis) — <https://composable-security.com/blog/6-security-sins-of-web3-bridges/>
3. **Lossless** — *ChainSwap post-mortem: what happened and how Lossless could have prevented it*, 21 July 2021 — <https://losslessdefi.medium.com/chainswap-post-mortem-deep-dive-into-the-exploit-b5e7d2f58758>

> The sections below are full English rewrites of the articles (facts, figures and addresses preserved; wording is our own). The originals at the links above are the authoritative text. On-chain source notes come from the registry's extracted `TokenMapped` source.

---

## 1. ChainSwap team — "ChainSwap Exploit 11 July 2021 Post-Mortem" (rewrite)

On **July 11, 2021**, the cross-chain bridge project Chainswap was exploited, which resulted in a total loss of **20 assets** on the bridge with a combined value of **$4 million**. The ChainSwap team has prepared and executed a compensation plan in consensus with the affected projects.

**Attack description.** The attacked contract code is at `0x06c24002f43e3AF904EeEc581734EA3A7DbF355E`. The attacker's address is `0xEda5066780dE29D00dfb54581A707ef6F52D8113`.

**What happened.** After investigating, the team found a bug in the token cross-chain quota code. The on-chain swap bridge quota is automatically increased by the signature node, intended to be more decentralised without manual control. However, due to a logical flaw in the code, this allowed invalid addresses that weren't whitelisted to automatically increase the amount.

**Current progress and compensation.** The bridge is offline. Mapping tokens have been frozen and the team is actively communicating with the affected projects. The compensation plan has been mostly finished. The ChainSwap smart contract had previously been sent to two contract audit companies to complete an audit; before re-opening the bridge, the code will be put under major audits to ensure safety.

**Future plans.** To bring a more rigorous, efficient bridge, the next development model will be adjusted to ensure maximum safety.

---

## 2. Composable Security — "6 security sins of Web3 bridges" (ChainSwap section, rewrite)

The article classifies bridge bugs. Bridges rely on off-chain relayers with the power to mint or unlock assets, so their security surface splits into WEB3 (contract bugs on either chain), WEB2 (attacking the relaying/verification infrastructure) and PEOPLE (social engineering of operators). The ChainSwap failure is presented as an **authorization** problem — a variant of "improper access control in treasury management".

On ChainSwap, M-of-N signature verification is supposed to gate releases. The abuse story: what happens if someone calls `receive()` on the destination chain **without any prior `send()`** on the source? `receive()` decreases the caller's quota after an automatic quota update, ending in `authQuotaOf`:

- `quota` — 0, read from an uninitialised mapping key;
- `quotaCap` — the cap, large;
- `delta` — `quotaCap / periods × seconds since last update`.

For an address that has never used the bridge, the last-update timestamp is 0. The current timestamp in seconds minus 0 is huge, so `delta` is huge; it is capped by `quotaCap`, "but it is still a nice number for sending nothing." In short: **whenever a brand-new address calls `receive()`, it gets `quotaCap` tokens for free.** ChainSwap followed the usual `approve`/`transferFrom` pattern in `_sendFrom`, which grants the bridge an allowance; combined with the always-decrementing quota, users are rewarded for leaving funds in the bridge as liquidity. The article lists the broader authorization sins alongside: undetected unauthorised calls, acting on behalf of other users, and invalid `approve`/`transferFrom` implementations (the same family as the later Multichain `permit` bug where WETH's fallback function raised no error).

---

## 3. Lossless — "ChainSwap post-mortem: what happened and how Lossless could have prevented it" (rewrite)

Lossless describes the ChainSwap hack as one of the most recent in a series against cross-chain bridges: taking place on **July 11, 2021**, the hack drained **almost $8 million** in assets and sent more than a dozen projects into a **99% plunge**. The affected tokens listed: **Antimatter (MATTER), Blank (BLANK), Corra (CORA), Dafi (DAFI), Nord Finance (NORD), Option Room (ROOM), Oro (ORO), Peri (PERI), Razor Network (RAZOR), Rocks (ROCKS), Umbrella Network (UMB), Unifarm (UFARM), Unido (UDO), Vortex (VTX), Wilder Worlds (WILD)**, as well as Chainswap's own token **ASAP**.

ChainSwap froze the BSC mapping-token addresses to filter out the hackers' addresses, warning users they might temporarily see 0 balance until filtering and forced burning of the hacked ASAP in the hacker's wallet was complete. The team said its **smart contract** was affected, not the wallets that interacted with ChainSwap, and that funds in individual wallets were safe.

Lossless (a hack-protection protocol) argues that if the affected tokens had embedded its code: stolen funds would have been frozen and returned automatically via the wrapped-token code; white-hat bots monitoring on-chain events would have flagged the unusual activity; and roughly **$8,800,000** in assets would have been saved.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-07-Chainswap_exp1` is a **calldata replay** of the real Ethereum attacker transaction at fork block **12,751,487**:

- The PoC builds a 4-element `Signature[]` array of attacker-chosen signatories (three distinct addresses plus one extra) and calls the proxy `0x7fe68FC06e1A870DcbeE0acAe8720396DC12FC86` with `receive(1, 0x941a9E3B91E1cc015702B897C512D265fAE88A9c, 1, 19_392_277_118_050_930_170_440, sigs)`.
- **Important caveat (from the registry):** the PoC encodes the call as `abi.encodeWithSignature("receive(uint256,address,uint256,uint256, Signature[])")`, whose string form is malformed for a `tuple[]` parameter; the selector actually sent is `0x6c648fca`, not the real `0xa653d60c`. The trace shows the proxy forwarding through `Factory.productImplementations("TokenMapped")` → `TokenMapped: 0xEc2c74…E8a` and the implementation reverting with *"unrecognized function selector … which has no fallback function"*. Because the call is wrapped in `proxy.call(...)` and the boolean return is ignored, the test still reports `[PASS]` while no tokens move. The vulnerability is therefore established from the extracted source and from the historical transaction, not from this replay.
- Source analysis (registry): `receive()` checks `require(signatory == signatures[i].signatory)` — self-consistent, not against a validator list — and `authQuotaOf` clamps `delta = quotaCap × (now − 0) / period` to `quotaCap`, so a fresh signer holds **1% of total supply** of usable quota; `minSignatures = 3`, `received[fromChainId][to][nonce]` only blocks reusing the same tuple, so `nonce` increments defeat it. `TokenMapped`/`MappingToken` are Solidity v0.6.12 (optimizer 1, 200 runs).
- Cross-reference: `2021-07-Chainswap_exp2` replays the BSC side (proxy `0x089165ac9a7Bf61833Da86268F34A01652543466`, fork block 9,042,274, `volume = 500,000`), and also reverts in the replay for the same selector reason.
