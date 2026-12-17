Bonzo Lend — a price feed that answered the wrong question correctly

name  : Bonzo Lend (Hedera) × Supra pull-oracle — folder bonzo
date  : 2026-07-11, 00:51:39–00:51:57 UTC (price write, then two borrows); paused 01:41 UTC
impact: ~$9,050,000 — 6,634,528.202695 USDC and 34,518,389.36109841 WHBAR borrowed against collateral valued by a price of 10^30 HBAR; TVL $14.3M → ~$3.06M (−78%)
type  : signature verification — the oracle verifier accepted the BLS point at infinity as a valid committee signature and a zeroed public key as a valid committee key, because both satisfy the pairing equation
src   : Supra's verifier is closed-source; no contract or repository is public (§ src.md)
        deployed on Hedera: Supra pull-oracle 0.0.4323024, verifier 0.0.4323006, BN254 pairing precompile 0.0.8
        Bonzo: LendingPool proxy 0.0.7308459, price adapter 0.0.7308480, S-Value storage 0xd02cc7a6… (src.md §1)
        tx: Hedera 0.0.995584-1783731093-686041919 = EVM 0xd50c55e24eb8483ec55bf74e84fc9853d0f0fe36f64abdb812a2d9afa2a10a60
        fix: no public patch; Supra published the three checks it added (fix.md)

## The setup: one oracle, no second opinion

Bonzo Lend is a lending market on Hedera. A borrower deposits collateral, and the protocol computes
how much can be borrowed from the *price* of that collateral. On Hedera, Bonzo's prices for SAUCE
and WHBAR came from exactly one place: Supra's pull-oracle. Chainlink was wired in for HBAR/USD only,
so for the pair that mattered — SAUCE priced in wHBAR — there was no second feed, no TWAP, no
deviation band and no circuit breaker. Whatever number the oracle contract held was the number the
lending pool used, at full weight, in the same block.

Supra is a *pull* oracle: prices are not pushed by Supra, they are pulled on-chain by whoever calls
the update function, and the contract's job is to check that the number in the call was signed by
Supra's committee. That check is a BLS verification over BN254:

    e(signature, G2) = e(H(message), committee_public_key)

Hedera exposes the pairing as an EIP-197 precompile at address 0.0.8. The caller supplies the
committee ID, the signed hash, the 64-byte signature (a G1 point: x, y) and the 128-byte aggregated
public key (a G2 point: x0, x1, y0, y1). The precompile returns 1 if the pairing product is 1.

That is the entire trust boundary between an attacker's calldata and Bonzo's loan book.

## What went wrong, in the order it went wrong

Four small decisions, each reasonable alone, composed into a full break.

**One — the committee ID is chosen by the caller, and an unknown ID does not fail.** The attacker
passed committee ID 2. Supra's on-chain state held keys for committee 1 only, so the lookup for ID 2
fell through and returned a zero-filled public key instead of reverting. A missing key became a key
of all zeros.

**Two — the zero key is a valid G2 point.** In the BN254 encoding used by EIP-197, (0, 0) is not an
error; it is how the point at infinity is written. Supra's verifier did not reject it, and did not
check that the key was on the curve or in the correct subgroup either.

**Three — the signature is also the point at infinity, and the pairing is happy.** The signature
field in the attack transaction is `[0, 0]`. Bilinearity gives

    e(O, X) = 1 = e(Y, O)      for all X, Y

so with a zero signature *and* a zero public key the product of pairings is 1 without any secret
involved: `e(G, O) = 1 = e(O, H(m))`. The precompile's answer is not wrong. It is exactly right for
the points it was given. The point at infinity is the identity of the group, and the identity is a
perfectly legal element of an elliptic curve — in fact EIP-197 requires precompiles to accept it.

**Four — "true" was read as "the committee signed this".** The verifier returned success, the oracle
wrote the price, and Bonzo's adapter read it. Nothing downstream asked whether a price of
1,000,000,000,000,000,000,000,000,000,000 HBAR per SAUCE — 10^30, or about 5×10^30 times the real
rate of ~0.2 HBAR — was sane. There was no comparison against the previous value, no bound on how
far one update may move, and no feed to disagree.

Supra's own conclusion is the sentence to keep: *"The identity-element check alone would have
prevented this attack."* Everything above is a consequence of a verifier that proved a true theorem
about the wrong inputs.

## The attack, in five transactions

All times UTC, 2026-07-11; the reconstruction with the exact calldata is in poc.md.

    00:39:53  deposit 250 SAUCE into Bonzo — dust, and a position to borrow against
    00:40:00  watch a legitimate price update land; the calldata layout, committee ID and
              the exact hash encoding are now known
    00:51:39  submit the forged update: committeeHash 0xd4e6b48aef731cc8cd74b25fbaec267ff8a6269aea1f4be4ee19dda5ecbf3f7f,
              committee ID 2 (out of range), signature [0, 0], price 1 followed by thirty zeros
    00:51:47  borrow 6,634,528.202695 USDC
    00:51:57  borrow 34,518,389.36109841 WHBAR

No flash loan. No AMM manipulation. No reentrancy. One call to a verifier that returned 1, and two
calls to a lending pool that believed it. The 250 SAUCE deposit was not even needed to make the
borrow legal — it was needed to make the account look like a borrower.

The price was repaired by the next honest update at 01:36, restoring ~0.1964 HBAR. By then the
attacker had already bridged roughly $5.25M out of Hedera to Ethereum over LayerZero — about 2.36K ETH
and 15.58 WBTC — and that leg was never returned. Between 01:11 and 01:36 a second wallet repeated a
smaller version of the same borrow (~$1M), then publicly claimed white-hat and repaid; Bonzo paused
the LendingPool at 01:41 and the Points programme at 05:50.

## Why a lending market with a good oracle model still lost

Bonzo did nothing exotic. It integrated one oracle, trusted its signature check, and computed
loan-to-value from the result. The three things that would have caught this are all boring, and all
optional until they are not:

    a floor and a ceiling on any single update   a 10^30 price is not a market move, it is a bug
    a second source or a TWAP                   SAUCE/wHBAR had exactly one writer
    a staleness-and-deviation guard on use      the value was used in the same slot it was written

The verifier's failures were Supra's. The decision to price a whole lending market off a single
unbounded update was Bonzo's. A protocol that consumes an oracle is not buying a boolean; it is
buying an assumption, and the assumption here — "if it verified, it is a real market price" — was
never true.

## The general shape

Every point-at-infinity bug looks like this from the outside: a cryptographic check returns the
correct answer for degenerate inputs, and the caller treats that answer as evidence about the real
world. The fix is not cryptographic sophistication, it is a list of preconditions — signature not
the identity, key not the identity, key on the curve, key in the subgroup of the right order, key
actually present for the committee ID claimed. Supra added three of those five (fix.md). Two of them
alone would have stopped this; any one of the three would have.

The lesson is worth stating plainly, because it recurs across chains and across years: a verifier
that is asked "is this a valid signature?" will sometimes honestly say yes to a signature over
nothing, by a key that owns nothing, and the protocol on the other side will treat that yes as a
price. Ask the verifier what it actually proved.
