Initia — a string that said "I am a ConstructorRef", and a signer for any address

name  : Initia L1 (interwoven-1) — `initia_std::copyable_any` / `initia_std::json` / `initia_std::object` — folder initia
date  : exploitation 2026-12-16 (CCTP mint 12:48:35 UTC, last swap 12:52:11 UTC); L1 halted 12:56:45 UTC at block 24,692,814; on-chain bounty offer 15:36:11 UTC, deadline 2026-12-17 15:30 UTC
impact: 3,474,652.61 USDC out of eight Initia addresses (2,025,627 from the reserve backing the USDC.n → USDC (Injective) migration, 1,449,025 from the iUSD collateral vault, and dust from six more), bridged over IBC/CCTP and swapped to 3,474,627.27 DAI on Velora within minutes. The governance address was impersonated to lift a 20%-per-hour outflow cap that had been added after the November incident. Third Initia incident in under two months (~$6.8M across the three)
type  : type confusion in the standard library — `copyable_any::unpack<T>` authenticates with a *string* field (`type_name`) and rebuilds `T` with `from_bytes`, while `pack<T>` requires `drop + store + copy`. The asymmetry means a `drop`-only authority type (`object::ConstructorRef`) can never be packed but can be unpacked, and `json::unmarshal` can mint the `Any` with any label. Result: `object::generate_signer` on a forged reference = a signer for an address of the attacker's choosing
src   : initia-labs/movevm @ `a15fe49d492f5369dff63e29722334815e833bcc` — `precompile/modules/initia_stdlib/sources/`: `copyable_any.move` (whole module, verbatim), `json.move` (`unmarshal`/`unmarshal_json_value`), `object.move` (`ConstructorRef`, `create_object_internal`, `generate_signer`), `from_bcs.move` (the warning that was ignored). See src.md
        PoC: no public exploit code. poc.md is a **text simulation** — off-chain BCS construction, the JSON envelope, the five-call chain, and the real on-chain trace with timings — marked as reconstructed
        fix: **no patch published** as of 2026-12-17. fix.md gives the one-line symmetry fix, the constructibility fix and a state-checking defence, and says plainly which of them are ours

## Provenance, stated up front

Initia's own statement is narrow: a MoveVM vulnerability let the attacker "impersonate any address
onchain", and the affected code "has been audited and unchanged since genesis". The mechanism — forged
`Any` → `ConstructorRef` → `generate_signer` — was published by Defimon Alerts / Telem and has **not**
been confirmed by Initia. No post-mortem exists yet. This folder therefore separates the two: the
**transaction and the losses are fact** (hashes, timings, amounts), the **mechanism is a well-supported
reading of the source** that we quote, and where a step is inference we say so.

## The invariant that was supposed to hold

In a Move object model, authority is a value that cannot be copied and does not survive being thrown
away:

    struct ConstructorRef has drop {
        self: address,
        /// True if the object can be deleted.
        can_delete: bool,
        version: u64,
    }

`drop` only. No `store`, no `copy`. You can hold it, pass it by reference, or destroy it — you cannot
copy it, and you cannot put it into a struct that requires `store`. It is the one-time right to finish
creating an object, and the only thing that makes it unforgeable is that Move does not let you
manufacture values of a struct from outside its module.

Two library decisions dismantled that:

    copyable_any::pack<T: drop + store + copy>(x: T): Any      // ConstructorRef fails this
    copyable_any::unpack<T>(x: Any): T                        // ConstructorRef passes this

and the module's own comment says the wrapper is "The same as `any::Any` but with the copy ability".
`Any` is `{ type_name: String, data: vector<u8> }` — a label and a bag of bytes. `pack` writes the label
with `type_info::type_name<T>()`. `unpack` compares the label with `type_info::type_name<T>()` and, if
they match, calls `from_bytes<T>(x.data)`.

**The label is a string.** It is compared, not proved. And `from_bcs` — the module that provides
`from_bytes` — carries this warning at the top of the file:

    Note that it is not safe to define a generic public `from_bytes` function because this can violate
    implicit struct invariants, therefore only primitive types are offerred. If a general conversion
    back-and-force is needed, consider the `initia_move::Any` type which preserves invariants.

The mitigation proposed in that sentence is the thing that failed. `from_bytes` is `public(friend)` and
lists exactly two friends — `initia_std::any` and `initia_std::copyable_any` — so the framework did
constrain *who* could deserialize arbitrary types. It just assumed the wrapper's label was evidence.

## The second door: `json::unmarshal`

`json::unmarshal<T: drop>(json: vector<u8>): T` builds a Move value of any type with `drop` from JSON,
field by field, through a native (`unmarshal_internal`). `Any` has `drop, store, copy`, so it is a legal
target — and once `Any` is a legal target, the attacker controls both of its fields:

    type_name    the exact string `type_info::type_name<ConstructorRef>()` returns
    data         the BCS bytes of the `ConstructorRef` they wish existed: 32-byte address,
                 1-byte bool, 8-byte u64 — 41 bytes, computable offline with no Move code at all

The `from_bytes` warning above anticipates precisely this ("can violate implicit struct invariants") and
the fix in 2022-era Sui (where this code originates) was to not expose a public generic converter. Initia's
version exposed one behind a label check, and added a JSON deserializer that can construct the wrapper.

One detail from the reporting is worth flagging as *unconfirmed but load-bearing*: the stdlib has a test,
`test_json_module_permission`, that expects unmarshalling a `ConstructorRef` **directly** to fail — i.e.
`unmarshal_internal` does perform a module-permission check. If so, the check validated the type being
requested (`Any`, a std type, allowed) and never looked at what the payload claimed to be. A permission
check on the envelope, not the contents.

## Why it is a signer, and why nothing stopped it

    public fun generate_signer(ref: &ConstructorRef): signer {
        account::create_signer(ref.self)
    }

No version check, no existence check, no comparison against `ObjectCore` — just "make a signer for the
address in this struct". Compare the sibling function, which does validate:

    public fun generate_signer_for_extending(ref: &ExtendRef): signer acquires ObjectCore {
        let object_core = borrow_global<ObjectCore>(ref.self);
        assert!(ref.version == object_core.version, error::permission_denied(EVERSION_MISMATCH));
        account::create_signer(ref.self)
    }

`ExtendRef` is checked against global state; `ConstructorRef` is not. The design assumption is that a
`ConstructorRef` needs no check because it is unforgeable — an assumption that was true until `unpack`
handed one out to anyone who could spell its name.

## The attack, in the order it ran

    1. publish a module (permissionless on Initia) — nothing in it needs a privileged caller
    2. json::unmarshal an Any whose label is `0x1::object::ConstructorRef` and whose data is the BCS of
       `ConstructorRef { self: victim, can_delete: false, version: 0 }`
    3. copyable_any::unpack<ConstructorRef>(that Any) — label matches, from_bytes succeeds
    4. object::generate_signer(&forged_ref) — a signer for the victim address
    5. spend: eight addresses, one transaction, then the governance signer to lift the 20%/hour cap on
       USDC leaving for Injective

Twelve minutes of chain time later the funds were a different asset on a different chain, and the L1
stopped at block 24,692,814.

## Why this belongs in this collection

Every other case here is one arithmetic or one entropy decision going wrong. This one is a **type-system
invariant** going wrong, and it fails in the most instructive way available: the code that was supposed
to enforce "only `pack` can create an `Any`" checked a *string*, the code that was supposed to make
`from_bytes` safe was `public(friend)` to exactly the wrapper that misused it, and the module that
converts bytes to values documents in its first paragraph that doing so "can violate implicit struct
invariants".

The chain of assumptions is visible in the source, in comments, years before the drain:

    a value is unforgeable  →  because its type cannot be constructed outside its module
    →  except through a generic wrapper  →  which is safe because it records the type name
    →  except the name is attacker-written data  →  and the payload is deserialized anyway

That is four hops, and each hop is a reasonable-looking sentence. The exploit is the fourth one.
