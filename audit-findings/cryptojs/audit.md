CryptoJS (Ill Bloom) — one library's weak random, five wallets, $5.7M

name  : crypto-js / `CryptoJS.lib.WordArray.random()` — folder cryptojs
date  : weak generator introduced 3.1.2-4 (2014-06-19, commit ff1f003); removed in 4.0.0 (2020-02); reported to maintainers 2026-06-10, fixed 2026-06-12; drains 2026-05-27 and 2026-05-30 → 2026-07-13, third wave 2026-07-20/21; advisory GHSA-rg76-677x-56q9 published 2026-08-05
impact: measured lower bound $5,690,922 through 2026-07-13 — $3.14M from 431 accounts on 05-27, $2.55M across addresses tied to 522 seeds in the second wave (including ~2.18M USDT from one Tron account on 07-04), plus ~$38,563 from 81 Chinese-mnemonic seeds in the third. 2,114 identified seeds with on-chain activity across Bitcoin, Ethereum, Tron, Rootstock and Polygon; the vulnerable population is estimated in the thousands and held ~$12.56M at its April 2022 peak
type  : a library-level PRNG downgrade — a Multiply-With-Carry generator seeded from `Math.random()` delivering effective `2^39` / `2^47` search spaces for nominal 128 / 256-bit requests, inherited by every wallet that used it for BIP-39 entropy
src   : brix/crypto-js — commit `ff1f0032ff58aedfcc44eb6aa7b2c78207a98009`, `src/core.js`, `WordArray.random()`, quoted verbatim in src.md §1; version history in §2
        PoC: Coinspect's enumeration is described, not published as code — poc.md reconstructs the search space and the drain waves, and points at the public address checker
        fix: crypto-js 4.0.0 uses the platform CSPRNG; the five affected wallet apps each needed a release, and every already-generated phrase needed replacing (fix.md)

## The defect, in twelve lines

`WordArray.random(nBytes)` is the function every downstream project calls when it wants "some random
bytes". In 3.1.2 the maintainer replaced the naive `Math.random()` loop with something that *looked*
stronger — a hand-rolled Multiply-With-Carry generator, the Marsaglia construction, seeded from
`Math.random()` and re-seeded per word from `Math.random()` again (src.md §1).

It is not a CSPRNG. It is a deterministic recurrence wrapped around a 53-bit float source, and the
effective state is small enough to enumerate: **~2^39** for a 128-bit request, **~2^47** for 256-bit,
per Coinspect. A BIP-39 phrase generated through it is not a 128-bit secret; it is a 39-bit one dressed
as twelve words.

The version history is the part that should worry any dependency auditor:

    3.1.2 - 3.3.0     weak MWC generator (except 3.2.0 and 3.2.1, which used native randomness)
    3.2.0 / 3.2.1     fixed
    3.3.0             weak code *restored*, because the fix "was considered a breaking change"
    4.0.0 (2020-02)   native CSPRNG, permanent — CVSS 9.0 advisory covers everything below 4.0.0

So an upgrade *within* 3.x could move a project from a fixed release back to a vulnerable one. That is
not a hypothetical: `ferrumnet/bip39`, a React Native fork, replaced upstream bip39's secure randomness
with CryptoJS, which is one documented route into shipping wallet apps.

## Who was affected

    RRWallet / RenrenBit   discontinued, no fix
    Milo                   discontinued, no fix
    Bexo Wallet            fixed in 20.1.0
    NanChat                fixed in 1.3.0 (deployed 2026-06-12), with a built-in migration tool
    Bitcoin Libre          fixed in version 4 (2024-07)

Coinspect (Juliano Rizzo) reported on 2026-06-10; NanChat shipped two days later. Two of the five are
dead products, which means their users have no upgrade path at all — only "generate a new seed
somewhere else".

## The drains

Two coordinated sweeps, then an encore:

    2026-05-27           $3.14M from 431 accounts
    2026-05-30 → 07-13   $2.55M across 522 seeds; ~86% of wave 2 was a single Tron account
                          (2.18M USDT on 07-04 — Coinspect had flagged that balance on 06-10 and
                          could not reach the owner in time)
    2026-07-20/21        $38,563 from 81 seeds derived from Chinese-language mnemonics — the attacker
                          widening the wordlist, not the balance sheet

The Chinese-mnemonic wave is the detail that makes the whole thing legible: the exploitable set is not
"addresses with money" but "phrases this generator could have produced", in every language and on every
derivation path the attacker chooses to enumerate. Anything outside Coinspect's monitored set is
equally guessable and simply uncounted.

## Why it belongs here

Every other case in this folder is one product making one mistake. This one is a **transitive**
mistake: five unrelated wallets, three chains' worth of victims, one 2014 commit in a library that most
of its users never looked at, still shipping in dependency trees a decade later. The lesson is not
"audit crypto-js". It is that entropy is the one dependency you cannot delegate without checking —
because the failure is silent, permanent, and only visible years later, on chain, in someone else's
sweep.
