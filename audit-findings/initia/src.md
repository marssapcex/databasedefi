Initia — the four library files, verbatim

Quoted unmodified from initia-labs/movevm at commit
`a15fe49d492f5369dff63e29722334815e833bcc`, `precompile/modules/initia_stdlib/sources/`. Everything below
is the framework's own text; nothing is paraphrased. `object.move` is quoted in part (the struct, the
creation path that mints the ref, and the two `generate_signer` siblings that differ).

================================================================================
§1  copyable_any.move — the whole module, 40 lines
================================================================================

module initia_std::copyable_any {
    use initia_std::type_info;
    use initia_std::from_bcs::from_bytes;
    use std::bcs;
    use std::error;
    use std::string::String;

    /// The type provided for `unpack` is not the same as was given for `pack`.
    const ETYPE_MISMATCH: u64 = 0;

    /// The same as `any::Any` but with the copy ability.
    struct Any has drop, store, copy {
        type_name: String,
        data: vector<u8>
    }

    /// Pack a value into the `Any` representation. Because Any can be stored, dropped, and copied this is
    /// also required from `T`.
    public fun pack<T: drop + store + copy>(x: T): Any {
        Any {
            type_name: type_info::type_name<T>(),
            data: bcs::to_bytes(&x)
        }
    }

    /// Unpack a value from the `Any` representation. This aborts if the value has not the expected type `T`.
    public fun unpack<T>(x: Any): T {
        assert!(
            type_info::type_name<T>() == x.type_name,
            error::invalid_argument(ETYPE_MISMATCH)
        );
        from_bytes<T>(x.data)
    }

    /// Returns the type name of this Any
    public fun type_name(x: &Any): &String {
        &x.type_name
    }

    #[test_only]
    struct S has store, drop, copy {
        x: u64
    }

    #[test]
    fun test_any() {
        assert!(unpack<u64>(pack(22)) == 22, 1);
        assert!(
            unpack<S>(pack(S { x: 22 })) == S { x: 22 },
            2
        );
    }
}

Note the shape of the hole. `pack` requires `drop + store + copy`. `unpack` requires **nothing**. Every
type that can be packed can be unpacked — and so can every type that cannot be packed, which is exactly
the set of `drop`-only authority references in the object model. The module has no test for the case
"`unpack` a type that `pack` would reject", because in the design's terms that case was supposed to be
unreachable.

================================================================================
§2  object.move — `ConstructorRef` has `drop`, and nothing else
================================================================================

    /// This is a one time ability given to the creator to configure the object as necessary
    struct ConstructorRef has drop {
        self: address,
        /// True if the object can be deleted.
        can_delete: bool,
        version: u64,
    }

The object is created and the ref handed back in the same function, in this order — the resource is
written to storage *before* the ref exists:

    fun create_object_internal(
        creator_address: address, object: address, can_delete: bool
    ): ConstructorRef acquires Tombstone {
        // create resource account to prevent address overapping.
        account::create_object_account(object);

        assert!(
            !exists<ObjectCore>(object),
            error::already_exists(EOBJECT_EXISTS)
        );
        let object_signer = account::create_signer(object);
        let version =
            if (exists<Tombstone>(object)) {
                let Tombstone { version } = move_from<Tombstone>(object);
                (version + 1)
            } else { 1 };

        move_to(
            &object_signer,
            ObjectCore {
                owner: creator_address,
                allow_ungated_transfer: true,
                version
            }
        );

        event::emit(CreateEvent { owner: creator_address, object, version });

        ConstructorRef { self: object, version, can_delete }
    }

And the two consumers, whose asymmetry is the whole story:

    /// Create a signer for the ConstructorRef
    public fun generate_signer(ref: &ConstructorRef): signer {
        account::create_signer(ref.self)
    }

    /// Create a signer for the ExtendRef
    public fun generate_signer_for_extending(ref: &ExtendRef): signer acquires ObjectCore {
        let object_core = borrow_global<ObjectCore>(ref.self);
        assert!(
            ref.version == object_core.version,
            error::permission_denied(EVERSION_MISMATCH)
        );

        account::create_signer(ref.self)
    }

`ExtendRef` is validated against `ObjectCore.version`. `ConstructorRef` is validated against nothing —
not even `exists<ObjectCore>(ref.self)`, which would have been true for every legitimately created ref
(see the ordering above: `move_to(ObjectCore)` happens before `ConstructorRef` is constructed).

================================================================================
§3  json.move — any struct with `drop`, from JSON
================================================================================

    /// Unmarshal JSON value to the given type.
    public fun unmarshal_json_value<T: drop>(json_value: JSONValue): T {
        unmarshal_internal(json_value.value)
    }

    /// Unmarshal JSON bytes to the given struct.
    ///
    /// NOTE: key `@type` is converted to `_type_`
    /// NOTE: key `move` is converted to `_move_`
    /// NOTE: key `signer` is converted to `_signer_`
    ///
    /// Enum unmarshaling is intentionally unsupported for security reasons.
    public fun unmarshal<T: drop>(json: vector<u8>): T {
        unmarshal_internal(json)
    }

    native fun unmarshal_internal<T: drop>(json: vector<u8>): T;

The comment "Enum unmarshaling is intentionally unsupported for security reasons" is the module telling
you it knows deserialization is a security boundary — it closed one case (enums) and left structs open to
any `T: drop`. `Any` is `drop, store, copy`.

================================================================================
§4  from_bcs.move — the warning, and the two friends
================================================================================

    /// This module provides a number of functions to convert _primitive_ types from their representation in `std::bcs`
    /// to values. This is the opposite of `bcs::to_bytes`. Note that it is not safe to define a generic public `from_bytes`
    /// function because this can violate implicit struct invariants, therefore only primitive types are offerred. If
    /// a general conversion back-and-force is needed, consider the `initia_move::Any` type which preserves invariants.

    ...

    friend initia_std::any;
    friend initia_std::copyable_any;

    /// Package private native function to deserialize a type T.
    ///
    /// Note that this function does not put any constraint on `T`. If code uses this function to
    /// deserialize a linear value, its their responsibility that the data they deserialize is
    /// owned.
    public(friend) native fun from_bytes<T>(bytes: vector<u8>): T;

Read the last comment twice: *"this function does not put any constraint on `T`. If code uses this function
to deserialize a linear value, its their responsibility that the data they deserialize is owned."*

`ConstructorRef` is a linear-ish value. Its ownership is precisely what the attack fabricated. The
safety argument that the first comment makes — "consider the `Any` type which preserves invariants" —
delegates the invariants to a wrapper whose only check is a comparison against a `String`.

================================================================================
§5  What is *not* quoted, and why

    `unmarshal_internal`'s native implementation (Rust, in the movevm crate) — the reporting claims it
    enforces a module permission check, with a test named `test_json_module_permission` expecting direct
    `ConstructorRef` unmarshalling to fail. We have not read that Rust code, so it is described in
    audit.md as reported, not quoted.

    the attacker's module — not published, and no public PoC exists. poc.md reconstructs the call chain
    from the four files above and labels it as a simulation.
