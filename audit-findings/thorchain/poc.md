THORChain — how it was done, and the state of the PoC

There is no public proof of concept. THORChain's technical report of 2026-07-03 describes the attack at the
protocol level and deliberately stops short of publishing a harness, on the stated ground that other projects
running the same GG20 code needed time to patch. The primitives it used are not secret: they are the class of
Paillier-modulus attacks published in 2023 as BitForge / Alpha-Rays and TSSHOCK, which exploit a threshold ECDSA
implementation that does not validate a peer's Paillier modulus as a product of two primes. What is missing from
the public record is only the pairing of those primitives with this specific relay.

The attack, as documented by THORChain

    step 1  join        the attacker churns in as an ordinary validator on 2026-05-13, ~635,000 RUNE bonded
                        across two addresses. A permissionless set means nobody vets it; the node is then
                        assigned to one of the five vaults at random.
    step 2  plant       when the vault's key material is set up, the attacker publishes a Paillier modulus built
                        from several small primes instead of two large ones. Its bit length is correct, its
                        factors are all above the 1000-prime trial-division window, and the quasi-safe-prime
                        proof the other nodes verify is satisfied — so it is accepted (src.md §3, §4).
    step 3  leak        during signing, the attacker's node deliberately fails one step of the MtA exchange,
                        864 times over about two and a half days. Each failure is a routine "node flakiness"
                        event carrying a small slash, which the attacker simply pays. Each failure also hands
                        over a fragment of a co-signer's key share, because the masking values in that proof are
                        drawn from ranges too small to hide the value they mask (src.md §1) and the verifier
                        never ties the two halves of the response together (src.md §2).
    step 4  sign alone  with enough fragments, the attacker reconstructs the vault's full private key and signs
                        outbound transactions directly, bypassing the signing ceremony entirely.

The theft

    vaults affected     1 of the 5
    transaction         all assets moved in a single transaction, before any halt could take effect
    assets              36.75 BTC (~$3M) plus ~$7M in tokens on Ethereum, BNB Chain and Base
    loss                first estimate $7.4M -> revised to ~$10.7M on 2026-05-15 19:10 UTC -> the July report
                        says "approximately $10M"
    chains              ETH, AVAX, BSC, BASE, DOGE, GAIA signing and trading halted automatically
    not exposed         EdDSA chains, including Solana — a different signature scheme, not vulnerable to this
                        class, which is why splitting liquidity across chains capped the loss

Why nothing stopped it

    the solvency checker   worked as designed and halted chains within ~52 minutes of the unauthorised
                           transactions. It could not help: the key was already reconstructed, and the
                           outbound transactions were signed outside the ceremony the checker guards.
    the signing failures   were the signal. 864 failures from one node over two and a half days is, in
                           THORChain's own words, "a disproportionately large share of signing failures". The
                           protocol slashed per failure but had no aggregate view of who was failing.
    the proofs             did not prove what they appeared to. A modulus proof that trial-divides by primes
                           under 1000, a factor proof that does not exist, and an MtA range proof whose
                           masks are too small — three individually low-severity gaps that compose into a
                           deterministic key leak.

What a reproduction would need, and does not have

    a harness that runs keygen between honest parties and one party that supplies a multi-prime modulus
    (any of the 2023 published constructions works), then loops signing with a deliberately malformed MtA
    response, measuring how many fragments a single failure yields for the given parameter sizes. THORChain
    reports the count it observed (864) and no bits-per-failure figure, so any such number in a write-up would
    be invented. The honest statement is: the leak exists in the code quoted in src.md, it was run 864 times,
    and the vault key fell out.

One correction worth recording, because it is a different bug with the same name in the news

    on 2026-12-11 THORChain paid out 0.667 ETH because its validator and its Ethereum signer parsed a
    60-character bech32 withdrawal address differently — the validator accepted the address, the signer kept
    the hex prefix and zero-padded it, and the payout to the "missing" address stayed open and was re-paid
    twelve times, each time covered by slashing node bonds. That is a parser-mismatch bug worth ~$2,000, not
    this incident, and it is not a second $10M loss.
