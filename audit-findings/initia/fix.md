Initia — no patch exists yet; here is what the patch has to be

================================================================================
0. Status, stated plainly
================================================================================

As of 2026-12-17 there is **no published fix**. Initia halted the L1 at block 24,692,814, said the
affected code "has been audited and unchanged since genesis", opened an on-chain bounty conversation with
a 2026-12-17 15:30 UTC deadline, and has not published a post-mortem, a patch, a restart date or a
compensation plan. Upbit and Bithumb suspended INIT withdrawals; several rollups halted with the L1.

Everything in §1-§4 below is therefore **ours, not Initia's**: the minimal changes that close this
specific hole, written against the source quoted in src.md. They are proposals with reasoning, not a
released diff, and they should be read as such.

================================================================================
1. The one-line fix: make `unpack` match `pack`
================================================================================

    -    public fun unpack<T>(x: Any): T {
    +    public fun unpack<T: drop + store + copy>(x: Any): T {
             assert!(
                 type_info::type_name<T>() == x.type_name,
                 error::invalid_argument(ETYPE_MISMATCH)
             );
             from_bytes<T>(x.data)
         }

Why this is sufficient for the reported chain: `pack` already requires `drop + store + copy`, so every
type that a legitimate `Any` can hold satisfies those bounds, and requiring them on `unpack` costs nothing
to honest code. `object::ConstructorRef` is `has drop` only — it fails `store` and `copy` — so
`unpack<ConstructorRef>` would no longer compile, and the forged value can never leave the wrapper.

The deeper statement: **the set of types that can be produced must equal the set that can be consumed.**
`pack` and `unpack` are two halves of one channel, and the guarantees are only as strong as the weaker
end. `any.move` (the non-copyable variant) has the same shape and needs the same audit before anyone
assumes it is safe — we did not quote it, so treat that as a check to run, not a finding.

================================================================================
2. The constructibility fix: `json::unmarshal` must not mint wrappers
================================================================================

Even with §1, `unmarshal<T: drop>` remains a generic "build any droppable struct from attacker JSON"
primitive. It should not be able to construct std types whose purpose is to carry a provenance claim.
Two workable shapes (both used in other Move lineages):

    a deny rule in `unmarshal_internal`
        refuse to deserialize types in the framework's own address range unless explicitly opted in.
        `Any`, `Any`-likes and anything else with an invariant become unconstructible from JSON, and
        user modules keep the feature

    an opt-in attribute
        `#[json]` (or equivalent) on structs that are plain data. Deserialization becomes a property the
        defining module grants, not a property the caller discovers. This inverts the default: today
        everything with `drop` is deserializable, including the wrapper that authenticates authority

The reported evidence that a module-permission check already exists — the `test_json_module_permission`
expecting a direct `ConstructorRef` unmarshal to fail — suggests the mechanism is half-built and validated
the wrong thing: the type being *requested* (`Any`, a std type, permitted) rather than the type the
payload *claims* to be. A permission check on the envelope is not a permission check.

================================================================================
3. Defence in depth: `generate_signer` should look at the chain
================================================================================

    -    public fun generate_signer(ref: &ConstructorRef): signer {
    -        account::create_signer(ref.self)
    -    }
    +    public fun generate_signer(ref: &ConstructorRef): signer acquires ObjectCore {
    +        let object_core = borrow_global<ObjectCore>(ref.self);
    +        assert!(
    +            ref.version == object_core.version,
    +            error::permission_denied(EVERSION_MISMATCH)
    +        );
    +        account::create_signer(ref.self)
    +    }

This one is checkable against the source, not just argued:
`create_object_internal` writes `ObjectCore { owner, allow_ungated_transfer, version }` **before** it
constructs and returns the `ConstructorRef` (src.md §2, the ordering is visible in the code). So every
honest `ConstructorRef` refers to an address that already holds an `ObjectCore` with a matching version,
and the assertion cannot fire for legitimate use. The forged ref pointed at the governance address, which
holds no `ObjectCore` for it — the assert would have aborted the transaction.

It also removes the asymmetry that made this feel safe: `generate_signer_for_extending` already validates
`ref.version` against `ObjectCore`. The constructor path was the only one trusting the value alone.

================================================================================
4. Structural lessons, beyond the three diffs
================================================================================

    a signer is the whole authorisation model, so its construction must be the most audited function in
    the framework. `account::create_signer` is one call away from any code path that can produce a
    `ConstructorRef` — deliberately, because that is how objects are made. Every one of those paths now
    needs a state check, not a type check

    a rate limit controlled by a single signer is not a rate limit. Initia added a 20%-per-hour cap on
    USDC outflows after the November incident; the December attacker impersonated the governance address
    and lifted it. Caps belong behind a timelock plus a quorum, so that compromising one key — or forging
    one signer — buys time, not throughput

    the third incident in eight weeks is the finding. Oct 23 (a MoveVM bug that minted unbacked tokens,
    ~$2.7M), Nov 9/10 (compromised rollup keys, reported at $3.27M, DefiLlama $615k), Dec 16 (this one).
    Three different primitives, one common property: the chain's own invariants were assumable rather
    than checked. A halt is not a fix, and "unchanged since genesis" is not an audit

    post-incident sequencing matters as much as the patch. The funds became DAI — unfreezable — eight
    minutes after leaving Initia, while the halt came at twelve. Any response plan that begins with
    "stop the chain" has already lost the race against a bridge plus a DEX aggregator

================================================================================
5. What users were told, and what it is worth

Initia's public position is narrow and correct as far as it goes: a MoveVM flaw allowed impersonating any
address, the code was audited, and the team is working with law enforcement, security firms, validators
and exchanges. What is missing is the part every case in this folder eventually needs: which accounts
were drained, whether iUSD is still fully backed, whether the stdlib changes before restart, and how the
losses are covered. Until that exists, "halted" is a state, not a remediation.
