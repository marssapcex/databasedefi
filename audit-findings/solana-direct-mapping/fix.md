Solana Direct Mapping — the check that landed, the feature that did not, and what "fixed" means when nothing shipped

This one has an unusual fix section, because the vulnerability was closed *and* never existed in production, and
those are two separate facts. §1 is the timeline as the public record supports it. §2 is the patch line that
matters, at the exact commit. §3 is why that line is the correct fix and not a mitigation. §4 is the part of the
write-up that the patch contradicts, stated plainly. §5 is what the design would have had to do from the start —
ours, marked as such, since no such design was ever published. §6 is what an operator or auditor should take out
of it.

================================================================================
§1  Timeline
================================================================================

    2023-04-28  PR #28053 "Account data direct mapping" lands (`117a194b73`). The feature is written behind
                `feature_set::bpf_account_data_direct_mapping`; no cluster activates it. `vm_data_addr` is
                read from the caller's `AccountInfo.data` with no cross-check (src.md §2).
    2023-07-28  `6f88587652` — last state before the hardening PR. Still no `check_account_info_pointer`.
                This is the tree the published PoCs describe.
    2023-08-30  PR #32649 merges as `0f417199` — "direct mapping: improve memory permission tracking across
                CPI calls". It adds `update_caller_account_perms()` (state reset after CPI) **and**
                `check_account_info_pointer()` (identity check on key/owner/data). Both in one PR.
    2023-11-20  `d9147d7a77` — "always zero spare capacity if account alloc changes". Hardening continues.
    2024-03     `solana-labs/solana` is archived with the feature still in-tree and still gated off.
    2025-06-27  Anatomist Security publishes the write-up. Their report to Solana predates publication; the
                write-up records that the team "put the Direct Mapping feature on hold for further scrutiny".
    today       `anza-xyz/agave` `program-runtime/src/cpi.rs` has no `direct_mapping` in it at all. The code
                was deleted, not patched, and the gate never activated — verified 2026-12-16 by grep.

There is no CVE in this entry, no patch release, and no validator upgrade to point at. The mitigation was
"unshipped", which is the strongest mitigation available and the one that leaves the least evidence behind.

================================================================================
§2  The patch
================================================================================

`solana-labs/solana@0f417199186042028269830401687efe23e0ae18`, `programs/bpf_loader/src/syscalls/cpi.rs`,
verbatim:

    fn check_account_info_pointer(
        invoke_context: &InvokeContext,
        vm_addr: u64,
        expected_vm_addr: u64,
        field: &str,
    ) -> Result<(), Error> {
        if vm_addr != expected_vm_addr {
            ic_msg!(
                invoke_context,
                "Invalid account info pointer `{}': {:#x} != {:#x}",
                field,
                vm_addr,
                expected_vm_addr
            );
            return Err(SyscallError::InvalidPointer.into());
        }
        Ok(())
    }

called three times inside `from_account_info`, all under `if direct_mapping`, with `account_metadata` being the
runtime's own record for the account index the CPI instruction named:

    check_account_info_pointer(invoke_context, account_info.key as *const _ as u64,
                               account_metadata.vm_key_addr, "key")?;
    check_account_info_pointer(invoke_context, account_info.owner as *const _ as u64,
                               account_metadata.vm_owner_addr, "owner")?;
    ...
    let data = *translate_type::<&[u8]>(memory_mapping,
                                        account_info.data.as_ptr() as *const _ as u64,
                                        invoke_context.get_check_aligned())?;
    if direct_mapping {
        check_account_info_pointer(invoke_context, data.as_ptr() as u64,
                                   account_metadata.vm_data_addr, "data")?;
    }

Fourteen lines of logic, three call sites, one error variant. It is the smallest possible fix for this bug
because it restores the invariant the code already assumed: *the address space entry for an account is
identified by the account's index in the transaction, and by nothing the program can write.*

================================================================================
§3  Why this is the fix and not a mitigation
================================================================================

`update_caller_account()` (src.md §3) does two things wrong at once, and only fixing both would have been
enough:

  1. it derives the **identity** of a region from an **address** supplied by the caller, via a containment
     query (`region.vm_addr <= vm_data_addr < region.vm_addr_end`), which is satisfiable by any address inside
     any region;
  2. it applies a **capability transfer** (repointing `host_addr`) as a side effect of that lookup.

Any lookup that is "find something containing attacker-supplied bytes" can be steered; the fix therefore does
not try to make the lookup smarter, it makes the *input* trustworthy. After `check_account_info_pointer`,
`vm_data_addr` is no longer attacker-chosen: it must equal the address the runtime itself recorded for that
account index at serialization time. Everything downstream — the containment query, the `host_addr.set()`, the
CoW state machine — then operates on the right region by construction.

Contrast with the other half of the same PR, `update_caller_account_perms()`, which the write-up treats as the
thing that blocked its first exploit. That one only resets `region.state` after the CPI, keyed on the *same*
untrusted `vm_data_addr`; it narrows what the confused region is allowed to do, and does not stop the confusion
from happening. If the second exploit had run against a tree with the permission reset and without the pointer
check, permissions would not have stopped it — that is the entire point of choosing two attacker-owned accounts.
This is why the two lines of the write-up ("the patch blocked us" and "the vulnerability itself hadn't been
patched") cannot both be right about one tree, and §4 is where I say so.

================================================================================
§4  The contradiction in the published account, stated plainly
================================================================================

The write-up's sequence is: PoC v1 works → they pull the latest code → PR #32649's permission reset kills it →
"still, the vulnerability itself hadn't been patched" → they design the size-confusion exploit → the second PoC
works. The public history says PR #32649 added the state reset *and* `check_account_info_pointer`, in the same
merge, on 2023-08-30.

Consequence: on any tree that contains the permission reset, the fat-pointer copy in poc.md §3-§4 fails with
`InvalidPointer` inside `from_account_info`, because `data.as_ptr()` (LEVERAGE's VM address) is compared against
`account_metadata.vm_data_addr` (SWAP's). The second exploit as written cannot run on the tree it claims to beat.

Two explanations, and I am not going to pick one without evidence:

  a. **The PoC predates the whole PR.** Plausible: the write-up is a narrative assembled after the fact, and
     "we pulled the latest code" may mean a tree from before 2023-08-30. Their own first PoC is described as
     working on "an older version"; the second may be old too, with only the *explanation* of why v1 failed
     updated to the newest patch.
  b. **There is a bypass of `check_account_info_pointer` that the write-up does not disclose.** Less likely
     given the code, but not excludable from the outside: the check only fires under `direct_mapping`, it is
     skipped for the deprecated loader path (`from_sol_account_info`), and the ELF loader's own serialization
     path is where the metadata comes from. A bypass would live in one of those seams.

What would settle it: the report itself, or one commit hash from the finder. What would *not* settle it: reading
the write-up more carefully. I checked the four commits I could reach (`117a194b73`, `6f88587652`, `0f417199`,
`d9147d7a77`) and the function's presence is unambiguous across them — 0, 0, 11, 11 occurrences.

This matters for the vlog because the natural narration ("they patched something adjacent, the bug survived, they
found another way in") is the *better story* and it is the one the write-up tells. The code says the adjacent
patch contained the actual containment. I would rather show the check and let the correction be the interesting
part — a near miss in the report's own reconstruction is exactly the kind of detail that separates a vlog from a
summary.

================================================================================
§5  What a correct implementation would have had to do (ours, not Solana's)
================================================================================

Not published anywhere; this is the design note I would attach to the finding.

  1. **Identify regions by index, never by address.** The caller knows the account's index in the transaction
     and the callee carries `get_index_in_transaction()`; the mapping should be `&[MemoryRegion]` indexed the
     same way, and the update path should take an index. A containment search over attacker-supplied addresses
     is the bug, and every mitigation built on top of it inherits it.
  2. **Make the capability transfer explicit.** `host_addr` is a capability; changing it should be a single
     audited function that (a) takes an index, (b) re-checks that the account's owner and flags still permit
     whatever state it is about to record, and (c) has an invariant test asserting `region.vm_addr_end -
     region.vm_addr == region.len` and `host_addr` inside the account's allocation.
  3. **Never let the region's declared length outlive its buffer.** The size-confusion exploit exists because a
     region can be made to point at a smaller allocation while keeping a larger `vm_addr_end`. Either derive the
     bound from the buffer each time (cheap: one load, and `vm_to_host` already runs) or treat any capacity
     change as "rebuild the mapping, do not patch it".
  4. **Property-test the invariant, not the exploit.** A fuzz harness that mutates the `AccountInfo` structure
     in the caller's heap and asserts "no region ever ends up pointing outside the account it is indexed by"
     would have found this on the first afternoon; it is precisely the fuzzing that `check_account_info_pointer`
     is doing by hand at runtime.
  5. **Gate the feature behind a per-cluster rehearsal, not a flag.** Direct Mapping existed for two years
     behind a feature gate that was never switched on. The flag is what saved the network; the fact that the
     code was merged, hardened twice, and then deleted without ever running in production is also a process
     signal worth saying out loud.

================================================================================
§6  What to take out of it
================================================================================

For operators: nothing to upgrade, nothing to rotate. The entry is a counterfactual, and the only action it
implies is the general one — know which feature gates are off on your cluster and treat their code as untested.

For auditors: the fix commit is worth reading for the shape of the check, not the line. `check_account_info_pointer`
is eight lines that will never fire in normal operation, and it is the entire security boundary of a
zero-copy account model. When you review a runtime that stops copying, the first question is "who validates the
pointers now", and the answer must be a check on an identity the untrusted side cannot write.

For the vlog: this is the episode without a victim, and the discipline is to say so in the first thirty seconds.
The story is strong enough without inflation — a program writing eight bytes into its own heap, and a runtime
that turns that into the validator's return address.
