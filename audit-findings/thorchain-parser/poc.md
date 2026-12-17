THORChain — the string, the three parsers, and the arithmetic

No proof of concept was published. The incident is small enough to reconstruct from the payout address plus the
code quoted in src.md; everything below is derived from those two things and from the published account by
Avraham Eisenberg (12 payments, 0.667 ETH, 86 queued withdrawals) and XBToshi's description of it as a parser
mismatch. Nothing here is a test harness — it is the string's journey through the three parsers.

The paid address

    0x0000002f4ddbad61a7884667f77bae330ed61cae        40 hex characters: 3 zero bytes, then 17 bytes

    A 20-byte address whose first three bytes are zero is what a decoder produces when it is handed 17 bytes of
    address and left-pads. That is the fingerprint of the bug, and it fixes the length of the hex portion of the
    input at 34 characters.

The requested string, reconstructed

    0x2f4ddbad61a7884667f77bae330ed61cae  +  tq58lu      42 characters
    └────────── 34 hex characters ──────┘    └ 6 chars ┘

    Reporting gives the last six characters ("tq58lu") and says they are what makes the whole string a valid
    bech32 address. Stripping the three zero-padded bytes from the paid address gives the 34 hex characters
    above, which is exactly the length the padding implies. The reconstruction therefore fixes the input at
    42 characters starting with "0x", 34 of them hex — a string that is one valid Ethereum address to the signer
    and not a valid Ethereum address to anyone who checks properly.

Parser 1 — common.NewAddress (the state machine)

    alphaNumRegex  ^[:_A-Za-z0-9]*$                 letters, digits, colon, underscore: passes
    eth.IsHexAddress                               40 hex chars? no, and 6 of the 40 are not hex: fails
    bech32.Decode                                  valid checksum by construction: PASSES  ->  accepted

    char class of bech32 data is qpzry9x8gf2tvdw0s3jn54khce6mua7l, which contains 0, x and every hex letter
    except b, i, o — so a hex prefix plus six chosen characters can be brute-forced into a valid bech32
    checksum. That is the "too short to be a real address, but a valid address to this parser" trick.

Parser 2 — Address.IsChain(ETHChain) (the message validator)

    len(addrStr) == 42 && addrStr[:2] == "0x"       42 characters, starts with "0x": PASSES

    The check is length and prefix. It never looks at whether the other 40 characters are hex, so the string is
    "an Ethereum address" to the validator no matter what its middle contains.

Parser 3 — ethcommon.HexToAddress (the signer)

    FromHex           strip "0x" -> 40 chars -> even, no padding needed
    Hex2Bytes         hex.DecodeString stops at the first non-hex character ("t"), returns 17 bytes, error
                      discarded
    SetBytes          len(b)=17 < 20 -> copy(a[3:], b) -> 0x000000 || 17 bytes

    Result: 0x0000002f4ddbad61a7884667f77bae330ed61cae — a different address, controlled by the attacker, and
    a perfectly normal-looking one to every downstream component.

Why one payment became twelve, and twelve could become ninety-eight

    requested         withdraw 0.056 ETH to the malformed string (86 requests, ~4.78 ETH in total)
    paid              signer sends 0.056 ETH to 0x0000002f4d…1cae
    observed          the outbound lookup compares the address on the queued item with the address seen on
                      chain (src.md §8); "0x2f4d…tq58lu" != "0x0000002f4d…1cae", so no payment is found for
                      the request
    consequence       the request is treated as unpaid and stays open; the attacker's balance is not debited
                      for a payment that was made, and the same withdrawal can be signed again

    Twelve such payments landed between 22:14 and 22:18 UTC, ~0.667 ETH in total. Ethereum signing was halted
    at 22:20 UTC, six minutes after the first, with 86 withdrawals still queued — ~4.78 ETH that would have
    been paid the same way had signing resumed before the queue was repaired. Each of the twelve was booked as
    a failed payout and covered by slashing node operator bonds.

What a fixed version must assert, in one place

    exactly one address parser per chain, called by the memo parser, by ValidateBasic, and by the signer, and
    it must be a *strict* decoder: 40 hex characters for EVM, error on any trailing byte, error on a string
    that is not the chain's format. If the three call sites cannot share a function, then the signer must
    return an error rather than a zero-padded address — `HexToAddress` has no error channel by design, and a
    signing path that needs to reject addresses must not use it. Both rules were broken here, and the "bech32
    would succeed any string" comment in src.md §1 has been sitting in the code saying so.
