Solana Direct Mapping — the region, the pointer it is rebuilt from, and the check that was not there yet

Provenance. `solana-labs/solana`, fetched 2026-12-16 from `api.github.com`:

  - `programs/bpf_loader/src/syscalls/cpi.rs` at `6f88587652` (2023-07-28) — **pre-fix**, §2-§4. This is the last
    state of the file before PR #32649 merged; it is the tree the published PoC was written against.
  - the same file at `0f417199186042028269830401687efe23e0ae18` (2023-08-30, the merge of PR #32649) — **the
    patch**, §5. `check_account_info_pointer()` appears here and nowhere earlier: it occurs 0 times at
    `117a194b73` (2023-04-28, the commit that introduced Direct Mapping, PR #28053), 0 times at
    `6f88587652` (2023-07-28), 11 times at `d9147d7a77` (2023-11-20).
  - `solana-labs/rbpf` at `v0.8.0`, `src/memory_region.rs` — §1, §6. The `MemoryRegion` type the runtime pins.

All excerpts below are verbatim, with line numbers from the fetched files. Nothing here is reconstructed.

================================================================================
§1  `MemoryRegion` and `MemoryState` — the object being rewritten
================================================================================

Verbatim, `src/memory_region.rs`, `solana-labs/rbpf@v0.8.0`:

    pub enum MemoryState {
        /// The memory region is readable
        #[default]
        Readable,
        /// The memory region is writable
        Writable,
        /// The memory region is writable but must be copied before writing. The
        /// carried data can be used to uniquely identify the region.
        Cow(u64),
    }

    pub struct MemoryRegion {
        /// start host address
        pub host_addr: Cell<u64>,
        /// start virtual address
        pub vm_addr: u64,
        /// end virtual address
        pub vm_addr_end: u64,
        /// Length in bytes
        pub len: u64,
        /// Size of regular gaps as bit shift (63 means this region is continuous)
        pub vm_gap_shift: u8,
        /// Whether the region is readonly, writable or must be copied before writing
        pub state: Cell<MemoryState>,
    }

`host_addr` is a `Cell`, not a `&mut` field, because the runtime mutates it after the mapping is built: that is
the whole point of the update path in §3. `vm_addr`/`vm_addr_end`/`len` are **immutable** once the mapping
exists ("Address spaces are fixed", §3) — the region's *size* is decided by the account's data length at the
time of serialization, and nothing re-checks it afterwards. That asymmetry is the bug's second half.

================================================================================
§2  `CallerAccount::from_account_info` — where `vm_data_addr` is read off the caller's heap
================================================================================

Verbatim, `cpi.rs@6f88587652`, `from_account_info` (lines 48-55 and the data-translation block):

    fn from_account_info(
        invoke_context: &InvokeContext,
        memory_mapping: &MemoryMapping,
        is_loader_deprecated: bool,
        _vm_addr: u64,
        account_info: &AccountInfo,
        original_data_len: usize,
    ) -> Result<CallerAccount<'a>, Error> {
        // account_info points to host memory. The addresses used internally are
        // in terms of the vm memory space, so we need to translate them to host memory
        ...

    let (serialized_data, vm_data_addr, ref_to_len_in_vm) = {
            // Double translate data out of RefCell
            let data = *translate_type::<&[u8]>(
                memory_mapping,
                account_info.data.as_ptr() as *const _ as u64,
                invoke_context.get_check_aligned(),
            )?;

            consume_compute_meter(...)?;

            let translated = translate(
                memory_mapping,
                AccessType::Store,
                (account_info.data.as_ptr() as *const u64 as u64)
                    .saturating_add(size_of::<u64>() as u64),
                8,
            )? as *mut u64;
            let ref_to_len_in_vm = unsafe { &mut *translated };

Note the two-step translation: `translate_type::<&[u8]>` validates only the location of the **fat pointer** (it
must be readable, aligned, in bounds), and the resulting `&[u8]` carries the raw pointer *inside* it. Nothing
compares that inner pointer with any runtime-side expectation of where this account's data should live. Then:

    let vm_data_addr = data.as_ptr() as u64;

    Ok(CallerAccount {
        lamports,
        owner,
        original_data_len,
        serialized_data,
        vm_data_addr,
        ref_to_len_in_vm,
    })

`vm_data_addr` is therefore a verbatim copy of a `u64` out of the caller program's own memory. The account it
*should* describe is identified by the CPI instruction's account index; the address is identified by the caller's
`AccountInfo.data`. In the pre-fix tree, nothing ties the two together.

Note also that `lamports` and `owner` are translated *mutably* the same way — the fix in §5 ends up checking all
three fields ("key", "owner", "data"), which tells you the reviewers' understanding of the class.

================================================================================
§3  `update_caller_account` — the write that trusts it
================================================================================

Verbatim, `cpi.rs@6f88587652` (lines 1119-1149):

    fn update_caller_account(
        invoke_context: &InvokeContext,
        memory_mapping: &MemoryMapping,
        is_loader_deprecated: bool,
        caller_account: &mut CallerAccount,
        callee_account: &mut BorrowedAccount<'_>,
        direct_mapping: bool,
    ) -> Result<(), Error> {
        *caller_account.lamports = callee_account.get_lamports();
        *caller_account.owner = *callee_account.get_owner();

        if direct_mapping && caller_account.original_data_len > 0 {
            // Since each instruction account is directly mapped in a memory region
            // with a *fixed* length, upon returning from CPI we must ensure that the
            // current capacity is at least the original length (what is mapped in
            // memory), so that the account's memory region never points to an
            // invalid address.
            let min_capacity = caller_account.original_data_len;
            if callee_account.capacity() < min_capacity {
                callee_account.reserve(min_capacity.saturating_sub(callee_account.capacity()))?
            }

            // If an account's data pointer has changed - because of CoW or because
            // of using AccountSharedData directly (deprecated) - we must update the
            // corresponding MemoryRegion in the caller's address space. Address
            // spaces are fixed so we don't need to update the MemoryRegion's length.
            let region = memory_mapping.region(AccessType::Load, caller_account.vm_data_addr)?;
            let callee_ptr = callee_account.get_data().as_ptr() as u64;
            if region.host_addr.get() != callee_ptr {
                region.host_addr.set(callee_ptr);
            }

Three properties together:

  1. the region is found by the address in `vm_data_addr`, and `region()` answers "some region whose virtual
     range contains this address" — it is a containment query, not an identity query;
  2. the new `host_addr` is the callee's real buffer, chosen by the callee's account index — so the attacker
     does not choose the host pointer, only **which region receives it**;
  3. `vm_addr`, `vm_addr_end`, `len` and the region's state are untouched, so the hijacked region keeps its
     original size and permissions.

Property 3 is what makes the second exploit work: after the rewrite, "account A's memory" is "account B's
buffer" *with A's length*.

================================================================================
§4  `region()` / `find_region()` — the containment query in full
================================================================================

Verbatim, `cpi.rs@6f88587652`:

    pub fn region(
        &self,
        access_type: AccessType,
        vm_addr: u64,
    ) -> Result<&MemoryRegion, Box<dyn std::error::Error>> {
        // Safety:
        // &mut references to the mapping cache are only created internally from methods that do not
        // invoke each other. UnalignedMemoryMapping is !Sync, so the cache reference below is
        // guaranteed to be unique.
        let cache = unsafe { &mut *self.cache.get() };
        if let Some(region) = self.find_region(cache, vm_addr) {
            if (region.vm_addr..region.vm_addr_end).contains(&vm_addr)
                && (access_type == AccessType::Load || ensure_writable_region(region, &self.cow_cb))
            {
                return Ok(region);
            }
        }
        Err(generate_access_violation(self.config, access_type, vm_addr, 0, 0).unwrap_err())
    }

`AccessType::Load` skips even the writability requirement, so an attacker-supplied address only has to land
inside *any* region. Regions tile the VM address space without overlapping, and every instruction account gets
its own region at a layout that is fixed for a given transaction — the write-up's PoC relies on exactly that
determinism when it signature-matches the `MemoryRegion` array by hardcoded virtual addresses.

================================================================================
§5  The patch — `check_account_info_pointer`, in the same PR as the permission fix
================================================================================

Verbatim, `cpi.rs@0f417199` (2023-08-30). The new function:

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

and its three call sites inside `from_account_info`, all under `if direct_mapping`:

    check_account_info_pointer(
        invoke_context,
        account_info.key as *const _ as u64,
        account_metadata.vm_key_addr,
        "key",
    )?;
    check_account_info_pointer(
        invoke_context,
        account_info.owner as *const _ as u64,
        account_metadata.vm_owner_addr,
        "owner",
    )?;
    ...
    let (serialized_data, vm_data_addr, ref_to_len_in_vm, serialized_len_ptr) = {
        // Double translate data out of RefCell
        let data = *translate_type::<&[u8]>(
            memory_mapping,
            account_info.data.as_ptr() as *const _ as u64,
            invoke_context.get_check_aligned(),
        )?;
        if direct_mapping {
            check_account_info_pointer(
                invoke_context,
                data.as_ptr() as u64,
                account_metadata.vm_data_addr,
                "data",
            )?;
        }

The missing invariant becomes explicit: the `u64` sitting in `AccountInfo.data` must equal the VM data address
that the runtime recorded for **that account index** when it serialized the parameters. Copy another account's
fat pointer into this account's `AccountInfo` and `data.as_ptr()` is no longer `account_metadata.vm_data_addr`,
so the CPI fails with `InvalidPointer` before a `CallerAccount` is built — long before §3's `host_addr.set()`.

This is the same PR that also added `update_caller_account_perms()` and the `MemoryState` reset the write-up
credits with killing its first PoC. Both halves merged on 2023-08-30.

================================================================================
§6  `store()` — why permissions do not save the second exploit
================================================================================

Verbatim, `src/memory_region.rs@v0.8.0` (`UnalignedMemoryMapping::store`, comments included):

    pub fn store<T: Pod>(&self, value: T, mut vm_addr: u64) -> ProgramResult {
        let mut len = mem::size_of::<T>() as u64;

        // Safety:
        // &mut references to the mapping cache are only created internally from methods that do not
        // invoke each other. UnalignedMemoryMapping is !Sync, so the cache reference below is
        // guaranteed to be unique.
        let cache = unsafe { &mut *self.cache.get() };

        let mut src = &value as *const _ as *const u8;

        let mut region = match self.find_region(cache, vm_addr) {
            Some(region) if ensure_writable_region(region, &self.cow_cb) => {
                // fast path
                if let ProgramResult::Ok(host_addr) = region.vm_to_host(vm_addr, len) {
                    // Safety:
                    // vm_to_host() succeeded so we know there's enough space to
                    // store `value`
                    unsafe { ptr::write_unaligned(host_addr as *mut _, value) };
                    return ProgramResult::Ok(host_addr);
                }
                region
            }
            _ => {
                return generate_access_violation(...)
            }
        };

The writability gate is `ensure_writable_region(region, ...)` — a check on `region.state`. The bounds gate is
`region.vm_to_host(vm_addr, len)`, which validates against `vm_addr_end`, i.e. **the region's own declared
extent**, not against the buffer that `host_addr` actually points to. Once `host_addr` is redirected at a
smaller buffer and the region's length is untouched, every store inside the region's range is legal by the
runtime's rules and an out-of-bounds write by the allocator's.

`unsafe { ptr::write_unaligned(host_addr as *mut _, value) }` is the whole security model in one line: the
pointer is trusted because a region said it was fine.

================================================================================
§7  Today: the code is gone
================================================================================

`anza-xyz/agave`, `program-runtime/src/cpi.rs` at `master`, fetched 2026-12-16: 87,339 bytes,
`grep -c direct_mapping` → **0**. The feature gate, the `CallerAccount` direct-mapping fields, the
`update_caller_account*` pair, all of it: deleted. `solana-labs/solana` (archived) still carries it at
`master`, gated off.

So the "fixed source" for this finding is not a patch to the vulnerable code; it is the absence of the
vulnerable code. fix.md §1-§3 is the timeline, the one real check that landed (§5 above), and what a
correct design would have had to do from the start.
