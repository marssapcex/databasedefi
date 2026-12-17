CryptoJS (Ill Bloom) — enumerating 2^39 phrases, and the two waves that did it

**No exploit code is published.** Coinspect published the analysis, a public address checker at
`illbloom.org`, and a lower bound on losses; the enumeration tooling stayed private. What follows is
reconstructed from their write-up, The Hacker News' reporting and the maintainer's advisory.

================================================================================
§1  The enumeration (reconstructed)
================================================================================

    target space       BIP-39 phrases produced through `WordArray.random()` in crypto-js 3.x
    effective size     ~2^39 for a 128-bit request, ~2^47 for 256-bit — per Coinspect
    cost               commodity hardware, not specialised rigs

    1. for each candidate in the reduced space, reproduce the MWC-with-`Math.random()` draw the way the
       library did it, take the resulting bytes as entropy
    2. build the mnemonic (which wordlist and which language the wallet used — Coinspect analysed both
       English and Chinese wordlists, and 128/256-bit entropy sizes)
    3. derive addresses along the derivation paths the wallet used
    4. check balances on Bitcoin, Ethereum, Tron, Rootstock and Polygon
    5. sweep

The scale is the part that separates this from a targeted theft. The attacker is not guessing *one*
user's phrase; he is enumerating a space that contains *every* phrase any affected app ever made, and
the space is small enough to walk.

================================================================================
§2  The waves (fact)
================================================================================

    2026-05-27              ~$3.14M from 431 accounts                       wave 1
    2026-05-30 → 07-13      ~$2.55M across addresses tied to 522 seeds      wave 2
                            incl. ~2.18M USDT from one Tron account (07-04)
                            — Coinspect had flagged that balance on 06-10 and could not reach the
                              owner in time
    2026-07-20/21           ~$38,563 from 81 seeds built from Chinese-language mnemonics
    --------------------------------------------------------------------------------------------
    measured total          $5,690,922 through 2026-07-13 (Coinspect; "lower bound")
    monitored set           2,114 seeds with on-chain activity, 5 chains
    peak exposure           ~$12.56M held by this population at its April 2022 peak — the drains
                            caught a fraction of what had passed through

Per-chain split of the two main waves (Coinspect): wave 1 — Bitcoin $2.57M, Ethereum $286K, Rootstock
$177K, Tron $81K, Polygon $23K. Wave 2 was ~86% a single Tron account.

================================================================================
§3  The third wave is the lesson
================================================================================

81 seeds, $38,563. Tiny money, and the most important data point in the case: the attacker went back and
**widened the wordlist**, not the balance sheet. It proves the exploitable set is not "wallets we know
about" but "every phrase this generator could have produced, in every language, on every derivation
path". Any audit that enumerates only English, only 128-bit, only the paths you thought of has measured
a lower bound.

================================================================================
§4  Who could check, and what they were told

Coinspect's checker takes **public addresses only** — never a phrase, seed, private key or backup file —
and reports whether the address appears in the known Ill Bloom datasets. That is the correct shape for
this kind of incident: the victim cannot test their own secret, because testing it *is* handing it over.

The five applications Coinspect named: RRWallet/RenrenBit and Milo (discontinued, no fix), Bexo Wallet
(fixed 20.1.0), NanChat (fixed 1.3.0, deployed 2026-06-12, with a built-in migration tool), Bitcoin Libre
(fixed in version 4, July 2024). NanChat is the only one that published a first-party advisory.

================================================================================
§5  What the PoC does not show

  It does not show that `crypto-js < 4.0.0` is exploitable by itself. The advisory is careful: an
  application is affected only if it used `WordArray.random()` for security-sensitive values. Plenty of
  projects depend on 3.x for hashing and never call this function.

  It does not give a complete victim count. Coinspect says the exposed population reaches into the
  thousands across Bitcoin and EVM chains, and declines to publish a wallet-by-wallet breakdown.
