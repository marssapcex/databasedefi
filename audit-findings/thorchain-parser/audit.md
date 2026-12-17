THORChain — one string, three parsers, one wrong payment

name  : THORChain (cross-chain liquidity network, Ethereum outbound signing path) — folder thorchain-parser
date  : 2026-12-11, 22:14-22:18 UTC (payments), Ethereum signing halted 22:20 UTC
impact: 0.667 ETH paid to an attacker-controlled address in 12 transfers; ~4.78 ETH in 86 further withdrawals left in the outbound queue, each still marked unpaid — the loss is borne by node operators through slashed bonds
type  : parser differential — the address validator, the message validator and the Ethereum signer disagree about what the same string means, so a withdrawal that is not a valid Ethereum address is paid to a different, valid one, and the protocol never matches the payment to the request
src   : thornode v3 @ 2026-11-12 — common/address.go (NewAddress, IsChain), x/thorchain/memo/memo.go (FetchAddress),
        x/thorchain/types/msg_swap.go (swap destination check), bifrost/pkg/chainclients/ethereum/ethereum.go:720,
        x/thorchain/manager_txout_current.go (outbound matching), and op-geth v1.101503.1 common/bytes.go + common/types.go — src.md §1-8
        no patch public; the v3.22 upgrade shipped the same day and its release notes describe no address-validation change
        PoC: none public — poc.md reconstructs the string and the arithmetic

## What happened

On 2026-12-11 at 22:14 UTC a wallet deposited 4.797 ETH into a THORChain trade account — the pooled balance
that makes repeat trades cheap — and submitted withdrawal requests to an Ethereum address that was not an
Ethereum address: 42 characters beginning "0x", of which the last six were not hex and made the whole string a
checksum-valid bech32 address. The state machine accepted it. The message validator accepted it. The Ethereum
signer then did what `ecommon.HexToAddress` always does: it decoded the 34 hex characters it could find, threw
away the error, and right-aligned the result into 20 bytes, producing `0x0000002f4ddbad61a7884667f77bae330ed61cae`
— an ordinary, valid address, in this case the attacker's.

Twelve payments of ~0.056 ETH went out between 22:14 and 22:18 UTC, 0.667 ETH in total. Ethereum signing was
halted at 22:20 UTC, six minutes after the first.

The more dangerous half is what happened after the halt. THORChain's outbound queue matches a payment to a
withdrawal by comparing address strings. The string it queued was not the string that got paid, so no payment
was ever found for those withdrawals; each stayed open, marked unpaid, and was re-signed — which is why the
attacker was paid repeatedly for the same balance. When the network was counted at 02:12 UTC on 2026-12-13,
86 withdrawals worth ~4.78 ETH were still sitting in the queue, each one a payment that had not been recognised
and could be made again if signing resumed before the queue was repaired.

Per Avraham Eisenberg, who traced and described it, node operators absorb the 0.667 ETH through slashed bonds:
a payout the network records as missing is charged to the bond of the nodes that signed it. Security researcher
XBToshi called it what it is — a parser mismatch between the validator and the signer.

## The three parsers

The bug is not that one function was careless. It is that three components answer "is this a valid Ethereum
address?" with three different parsers, and each answer is defensible in isolation:

**`common.NewAddress`** (the state machine). It tests TRON, ADA, then `eth.IsHexAddress` — which requires
exactly 40 hex characters — and then falls through to bech32, with the comment in the source: "Check bech32
addresses, would succeed any string bech32 encoded (e.g. GAIA)". A 42-character "0x…" string with a valid
bech32 checksum is therefore a valid `common.Address` (src.md §1).

**`Address.IsChain`** (the message validator). For every EVM chain it returns
`len(addrStr) == 42 && addrStr[:2] == "0x"` — length and prefix, nothing else (src.md §2). This is the check
`MsgSwap.ValidateBasic` relies on to prove the destination is on the target chain (src.md §5), and the check
`FetchAddress` implicitly bypasses by returning early on any string `NewAddress` accepts (src.md §3).

**`ethcommon.HexToAddress`** (the signer). `FromHex` strips "0x" and pads to even length; `Hex2Bytes` calls
`hex.DecodeString` and discards its error, so decoding stops at the first non-hex character; `SetBytes`
right-aligns into 20 bytes, zero-filling on the left (src.md §6, §7). No error channel, no length check, no
comparison against the requested string.

The composition is what makes it exploitable: six characters are enough to satisfy parser 1, a length and a
prefix are enough to satisfy parser 2, and parser 3 turns the remainder into a valid address with a predictable
three zero bytes in front. Nobody has to break a signature; the protocol simply pays someone else.

## Why the payment repeated

`GetOutboundItemByToAddress` compares `item.ToAddress.Equals(to)` — string equality between what was queued and
what was observed (src.md §8). Because the signer paid `0x0000002f4d…1cae` while the item says
`0x2f4d…tq58lu`, the observed outbound matches nothing. The item is not cleared, the withdrawal is not marked
paid, and the normal retry machinery does exactly what it is designed to do: sign it again. The attacker's
balance was never reduced for money that left the vault.

This is why a $2,000 incident is worth writing up. The direct loss is trivial; the failure mode is not. Any
protocol that queues payments and reconciles them by comparing address strings has this bug latent in it the
moment two components disagree about how to normalise an address.

## Fix

No patch is public. THORChain shipped v3.22 on the same day, which adds a `HaltOutbound` control (stop payouts
to external addresses while vaults can still move funds between themselves) and reverses three mistaken bond
slashes — but its release notes describe no change to address validation, and nothing available suggests the
upgrade caused the incident. The properties a fix needs:

- **one parser per chain, used everywhere.** `NewAddress`, `IsChain` and the signer must not each decide
  independently. In particular `IsChain` for EVM must be `eth.IsHexAddress`, not a length-and-prefix test, and
  a chain's destination must be validated *as that chain's format* at memo parse time, not accepted because
  some other chain's decoder liked it;
- **the signer must fail closed.** `HexToAddress` cannot report an invalid input, so a signing path that must
  reject addresses needs a strict decoder that returns an error on trailing bytes, on wrong length, and on a
  result that differs from the requested string. Compare the decoded address back to the item before signing;
  if they differ, refuse;
- **reconcile by value, not by string.** Match an outbound to its request by a normalised (chain-decoded) key,
  or by an id carried in the memo, so a formatting difference cannot leave a paid withdrawal looking unpaid.
  Until that exists, the queue must be audited before signing resumes — which is exactly the state the network
  was in with 86 withdrawals pending;
- **treat a "missing payout" as a circuit breaker.** One unmatched outbound is a bug; twelve in four minutes
  from the same destination is an attack. The halt came from a human at 22:20 UTC; the repeated unpaid
  detections were visible on chain before that.

## Timeline (UTC)

    2026-12-11 22:14  attacker deposits 4.797 ETH into a THORChain trade account and begins submitting
                      withdrawals to the malformed destination
    2026-12-11 22:14-22:18  12 payments of ~0.056 ETH to 0x0000002f4ddbad61a7884667f77bae330ed61cae,
                      0.667 ETH total; each booked as a missing payout covered by slashed node bonds
    2026-12-11 22:20  Ethereum activity halted, six minutes after the first payment; signing also paused on
                      Avalanche, Base and BNB Chain
    2026-12-11        v3.22 goes live the same day (adds HaltOutbound; reverses three bond slashes on TRON,
                      Ethereum and Bitcoin); release notes describe no address-validation change
    2026-12-13 02:12  86 withdrawals worth ~4.78 ETH still in the outbound queue, all still marked unpaid
    2026-12-13        Ethereum signing, Ethereum trading and secured-asset withdrawals to Ethereum still
                      halted; churning resumes for the first time since 2026-11-21
    2026-12-14        ecosystem recap: "Ethereum is back"
