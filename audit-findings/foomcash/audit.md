FoomCash — a verifier whose two blinding factors were the same number

name  : FoomCash (ZK privacy lottery, Ethereum + Base) — folder foomcash
date  : 2026-02-26 — both deployments emptied within about sixteen minutes of each other
impact: $2,260,000 gross across the two chains (24,283,773,467,434 FOOM); $1,840,000 returned to the project by Decurity the same day (90% of the Ethereum side); $320,000 retained under the protocol's own bounty terms on Base; net loss ~$420,000 including a $100,000 security fee
type  : trusted setup / verification key — the Groth16 verifier was deployed with `gamma2 == delta2 == ` the BN254 G2 generator, because the snarkjs Phase 2 contribution was never run. With the two equal, the pairing equation degenerates and a proof can be forged from public data alone, for any public input, without a witness
src   : verifier 0xc043865fb4D542E2bc5ed5Ed9A2F0939965671A6 (Ethereum), 0x02c30D32A92a3C338bc43b78933D293dED4f68C6 (Base)
        the verification key is public on-chain and reproduced verbatim in the PoC — src.md §1-3
        PoC: DK27ss/FoomClub-1.6M-PoC — FoomExploit.sol, FoomExploit.t.sol (poc.md)
        fix: none possible on the deployed contracts; the check that would have caught it is a deployment-time assertion — fix.md

## What the verifier was for

FoomCash is a privacy lottery and mixer: you deposit a note, later call `collect()` with a
zero-knowledge proof that you own an unspent note, and the contract pays out without learning which
deposit was yours. The Groth16 verifier is the entire security model. It is a few hundred bytes of
Solidity that checks one pairing equation over BN254:

    e(A, B) = e(α, β) · e(vk_x, γ) · e(C, δ)

A, B and C come from the caller. α, β, γ, δ and the IC points are constants in the verifying key,
readable by anyone. `vk_x` is a linear combination of the public inputs — here the Merkle root, the
nullifier hash, the recipient, the denomination — with the IC points.

Soundness rests on γ and δ being **independent** points, each `x·G2` for a random scalar `x` that the
trusted setup produced and destroyed. γ binds the public inputs; δ blinds the witness. If they are
distinct, no one can satisfy the equation without knowing a witness. If they are the same point, the
last two pairings merge:

    e(vk_x, γ) · e(C, δ) = e(vk_x, G2) · e(C, G2) = e(vk_x + C, G2)

and the attacker chooses both terms. Set `C = −vk_x` and that factor is `e(O, G2) = 1`. Set `A = α`,
`B = β` and the left side is `e(α, β)`, exactly what the right-hand side still holds. The equation is
satisfied by

    (A, B, C) = (α, β, −vk_x)

every element of which is read off the public verifying key.

## How the key got that way

snarkjs initialises the Phase 2 zkey with both parameters at the G2 generator as a **placeholder**,
expecting a contribution step to randomise δ. FoomCash deployed verifiers built straight from the
initialised, never-contributed key: `gamma2 = G2 generator`, `delta2 = G2 generator`. Foom's own
post-mortem describes it as "delta == gamma == G2 generator", and anyone can confirm it by reading
the constants out of the deployed contract — which is what the PoC does, quoting α, β and the IC
points as literal numbers in an exploit contract (src.md §2).

Two things follow, and the second is the one that made this a market-wide event rather than one
protocol's bad day:

    the check was never "does this proof match a deposit" — it was "does 1 = 1"
    nothing about it was secret. The key is on-chain; the forgery needs no insider, no leaked
    randomness, no bug in the circuit. Every deployment carrying the same placeholder was a
    standing invitation

Veil Cash was drained with the identical flaw six days earlier (2026-02-20, ~2.9 ETH). FoomCash did
not patch in the window between the public post-mortem and its own drain.

## What happened, in order

**Base first.** A researcher using the handle `duha_real` drained 99.97% of the Base lottery in ten
iterations, invoking `collect()` with a recomputed `C = −vk_x` for each new nullifier. This was not
covert: FoomCash had published a public bounty challenge on Bitcointalk whose terms were, in full,
"THE ONLY RULE IS CODE. If your code can take the funds, YOU'VE WON." The Base drain was inside those
terms, and the bounty was later settled at $320,000.

**Then Ethereum, by whoever moved first.** The Base transaction made the forgery visible on-chain, and
the Ethereum deployment — about $1.84M — ran the same broken verifier with no bounty protecting it.
Defimon detected it and executed the same forgery thirty times into its own address, then returned
approximately $1.84M to the project the same day at 10:11 UTC, for a $100,000 security fee.

**The count.** Ten iterations on Base, thirty on Ethereum, matching the 99.97% / 99.99% figures the
PoC prints. No flash loan, no reentrancy, no oracle, no privileged key. An attacker contract reading
α, β, IC0–IC4 and looping.

## The two lessons, and they are not the same

**First: a trusted setup is a deployment artifact and must be verified as one.** Proof systems are
inspected as code; ceremonies are trusted as process. The correct gate is mechanical — assert
`gamma2 != delta2`, assert both differ from the generator, and then *submit a fabricated proof to the
live verifier in a deploy script and require that it reverts*. A single failing test at deployment
would have caught this, and the same test would have caught Veil Cash.

**Second: this failure belongs to the point-at-infinity family, not to Groth16.** The algebra that
broke here is the same algebra that let Supra's BLS verifier accept a zero signature: an identity
element collapsing a pairing product to 1 (`e(O, X) = 1`), and a verifier that never asked whether any
of its inputs were degenerate. Groth16's own soundness proof assumes the verification key is honestly
generated; the protocol cannot be blamed for a key that was not.

The uncomfortable part is the interval. After Veil Cash's post-mortem on 2026-02-20, anyone holding
`gamma2 == delta2` on-chain knew — or could have known — that their pool was open. FoomCash's
contracts sat there for six days. In a system where the exploit is a public constant and the only
requirement is arithmetic, "we were not told" is not a defence; the verifier's key was published by
the protocol itself, at deployment.
