Solana Direct Mapping — a program writes its own account pointers, the runtime believes them, and the validator's stack is one bad `host_addr` away

name  : Solana runtime — the `bpf_account_data_direct_mapping` feature ("Direct Mapping") in `programs/bpf_loader/src/syscalls/cpi.rs`, with `MemoryRegion` / `MemoryState` from `solana-labs/rbpf`
date  : feature written 2023-04-28 (PR #28053), hardened 2023-08-30 (PR #32649); reported to Solana by Anatomist Security and published 2025-06-27 as "Pwning Solana for Fun and Profit". **The feature gate was never activated on mainnet**, so the report date is a publication date, not an incident date
impact: **network-wide if it had shipped.** A program-controlled `host_addr` rewrite gives a write primitive outside any account, then out-of-bounds access into the runtime's own heap, then the `MemoryRegion` array itself, then the validator thread's stack — i.e. remote code execution on every validator that executed the transaction. Anatomist puts the counterfactual at ">$9B TVL". Actual loss: **$0** — Direct Mapping was on hold and never enabled
type  : the runtime trusts a pointer the program can write. On CPI return, `update_caller_account()` locates the account's `MemoryRegion` by looking up `caller_account.vm_data_addr`, and that value is taken from `AccountInfo.data.as_ptr()` in the *program's* heap. A program can rewrite that pointer in its own serialized input, so the lookup can land on **another account's region**; the runtime then sets that region's `host_addr` to the callee's data buffer. Two accounts of different sizes turn the mistake into OOB read/write, and the `MemoryRegion` array is reachable from there
src   : `programs/bpf_loader/src/syscalls/cpi.rs` **pre-fix** at `solana-labs/solana@6f88587652` (2023-07-28) — src.md §2-§4, verbatim; the patch at `solana-labs/solana@0f417199186042028269830401687efe23e0ae18` (2023-08-30) — src.md §5; `MemoryRegion`/`MemoryState` from `solana-labs/rbpf@v0.8.0` — src.md §1, §6. Today's `anza-xyz/agave` `program-runtime/src/cpi.rs` contains **zero** occurrences of `direct_mapping`: the feature was shelved and the code deleted
        fix: `check_account_info_pointer()` — landed in PR #32649, the same merge that added the permission tracking the write-up blames for killing its first PoC — binds `AccountInfo.data`/`owner`/`key` to the runtime's own record for that account index. fix.md §1-§2 for the timeline, §3 for the check, and §4 for why the published second exploit cannot run against it
        PoC: published by Anatomist in the write-up, reproduced verbatim in poc.md §3-§5 with their own caveats (no account spraying, hardcoded offsets, ROP chain omitted). Their first PoC, which failed against the hardened tree, is in poc.md §2

## What "Direct Mapping" was trying to buy

Before the feature, every CPI copied account data into the callee's address space and copied it back on return. Direct Mapping removed the copies: the account's bytes live in `AccountSharedData` on the host, and the VM's virtual address space gets a `MemoryRegion` whose `host_addr` points straight at those bytes. A load from the VM address is a load from the account.

That is a large win — no serialization, no copy-back, and the runtime keeps `Arc::make_mut` semantics for free — and it moves the security boundary. With copies, a program could scribble over its own *copy* and the runtime validated the result at the boundary. Without copies, every store lands in real account state immediately, so authorisation has to be enforced per memory access, which is what `MemoryState::{Readable, Writable, Cow(id)}` is for, and what `ensure_writable_region()` does on the fast path of `store()` (src.md §6).

The whole design rests on one invariant: **a `MemoryRegion` points at the account it says it points at.** Everything else — read-only accounts staying read-only, the CoW state machine, the "spare capacity" zeroing, the realloc bookkeeping — is bookkeeping on top of that invariant.

The bug breaks exactly that invariant, at the one place where the mapping is *updated* rather than read.

## The update path, and the pointer it trusts

On CPI return, the runtime has to fold the callee's changes back into the caller's view. Under Direct Mapping that means: if the callee's data buffer moved (CoW, `reserve()`, a deprecated direct `AccountSharedData` write), the caller's `MemoryRegion.host_addr` must be repointed at the new buffer. `update_caller_account()` does it in three lines (src.md §3):

    let region = account_data_region(
        memory_mapping,
        caller_account.vm_data_addr,
        caller_account.original_data_len,
    )?;
    ...
    let callee_ptr = callee_account.get_data().as_ptr() as u64;
    if region.host_addr.get() != callee_ptr {
        region.host_addr.set(callee_ptr);
    }

`account_data_region()` finds the region whose virtual range contains `vm_data_addr`; then the region's host pointer is overwritten unconditionally. The question that decides the whole feature is where `vm_data_addr` comes from.

It comes from `from_account_info()` (src.md §2):

    let (serialized_data, vm_data_addr, ref_to_len_in_vm, serialized_len_ptr) = {
        let data = *translate_type::<&[u8]>(
            memory_mapping,
            account_info.data.as_ptr() as *const _ as u64,
            invoke_context.get_check_aligned(),
        )?;
        ...
    };

`account_info` is the caller's own deserialized `AccountInfo`, living in the caller's heap. The `&[u8]` is translated *out of that VM pointer*, and the resulting host pointer becomes `vm_data_addr`. A program owns its heap. It can overwrite the fat pointer inside its own `AccountInfo` — the write-up's PoC does it with `ptr::copy` of the `Rc<RefCell<&mut [u8]>>` — and the runtime will happily translate whatever it finds there.

So the attacker chooses which region gets repointed, subject to one constraint: the new `host_addr` is the callee's real data buffer. The primitive is *pointer confusion between two accounts' memory regions*, not arbitrary address write — at first.

## Why the obvious version of the attack fails, and what the second one does

The first idea is the one everybody has: point a **writable** region at a **read-only** account's data and write to it. That steals funds directly — token accounts are just bytes, and their authority/amount fields are in those bytes. Anatomist's first PoC did exactly this (poc.md §2): trigger CoW on a writable "leverage" account, copy its `data` fat pointer over a victim's, CPI into a benign program that owns the victim, then write through the leverage account.

It stopped working on the current tree, and the reason in the write-up is the permission reset. PR #32649 — merged 2023-08-30, "direct mapping: improve memory permission tracking across CPI calls" — added `update_caller_account_perms()`, which re-derives the region from `vm_data_addr` after the CPI and *resets its state* to what the callee's account actually allows (src.md §5, where both halves of that PR are quoted). So a region whose host pointer was hijacked to read-only data is marked `Readable`, and the write fails the permission check. The confused pointer survives; the permission to use it does not. (That same PR also added a pointer check that reaches further than the permission reset does — audit.md's last section and fix.md §3-§4 — but follow the write-up's reasoning first, because the second exploit is built on it.)

The second idea is better because it does not need permissions at all:

1. **SWAP** — attacker-owned, data length `0x100`, small.
2. **LEVERAGE** — attacker-owned, larger; its `MemoryRegion.host_addr` gets repointed at SWAP's buffer.
3. Because the region's *length* is still LEVERAGE's (`0x400`, or after a `realloc`, up to `0xa00000`), reads and writes past SWAP's `0x100` bytes walk off the end of SWAP's buffer into whatever the allocator put next to it.

That is a clean OOB primitive of `0x300` bytes — on the host, in a Rust process, next to the runtime's own data structures. And the structures adjacent to account buffers are, of course, `MemoryRegion`s: each carries a `host_addr` and a `state`. Scan for them with a signature of the known VM layout, then rewrite one region's `host_addr` to `(*(ptr + 0x48) >> 21) << 21` — the thread's memory base — and set its state writable. From there the "POINTER" account's data *is* thread memory, and a ROP chain on the validator's stack is ordinary binary exploitation.

The published PoC stops at that primitive: hardcoded offsets, no account spraying, no ROP chain (poc.md §5, and their own closing paragraph). It is a proof of reachability, not a weapon. The distance between "arbitrary read/write in the validator process" and "code execution" is small but not zero, and nobody has published the missing steps.

## The honest assessment

Three things are true and they pull in different directions.

**The bug class is as serious as it gets.** A validator is not an application: every validator runs the same runtime, so RCE there is not "drain a protocol", it is "the cluster is yours" — sign with stolen vote/identity keys, rewrite the bank, silence consensus. The write-up's own framing is right, and the >$9B TVL figure is the amount the *network* was protecting, not an amount an attacker could have taken in one transaction.

**But it never existed on mainnet.** Direct Mapping sat behind the `bpf_account_data_direct_mapping` feature gate, and that gate was never activated. Anatomist's report landed while the feature was still under development, and the outcome recorded in their write-up is that Solana "put Direct Mapping on hold for further scrutiny" instead of shipping it. I checked the current tree: `anza-xyz/agave`'s `program-runtime/src/cpi.rs` has no `direct_mapping` in it at all — the code was removed. So the correct label for this entry is a **near miss with a catastrophic counterfactual**, not a hack: no attackers, no victims, no transaction to trace, nothing to `cast run`. Anyone who tells this story as "Solana was hacked in 2025" is telling it wrong.

**And the history is not quite the write-up's history.** This is the part I would put on screen, because it is checkable and it changes the lesson. Anatomist's narrative is: their first PoC died when they pulled the latest code and found the newly-added permission tracking, "the vulnerability itself hadn't been patched", so they built the size-confusion exploit. The public history says something slightly different, and I checked it against the files rather than taking either side's word:

  - `check_account_info_pointer()` — the function that compares `AccountInfo.data`/`owner`/`key` against the runtime's own `vm_data_addr`/`vm_key_addr`/`vm_owner_addr` for that account index — does not exist at `117a194b73` (2023-04-28, the commit that introduced Direct Mapping) and does not exist at `6f88587652` (2023-07-28). It exists 11 times at `d9147d7a77` (2023-11-20), and its first appearance is the merge of **PR #32649 on 2023-08-30** — the same PR, the same fifteen lines, as the `MemoryState` reset the write-up treats as unrelated.
  - With that check in place, the PoC as published cannot reach `update_caller_account()`: copying LEVERAGE's `Rc<RefCell<&mut [u8]>>` into SWAP's `AccountInfo` makes `data.as_ptr()` equal LEVERAGE's VM data address, while `account_metadata.vm_data_addr` is SWAP's, and the CPI returns `InvalidPointer` in `from_account_info` (src.md §5). The confused-pointer write at src.md §3 is never executed.

So one of two things is true: the second PoC was validated against a tree from before 2023-08-30, or it uses a bypass of `check_account_info_pointer` that the write-up does not disclose. I could not reproduce either way — Direct Mapping has no mainnet state to fork, and I am not going to claim a run I did not do. What is not in doubt is the missing validation itself and the fact that the check that closed it was written, merged, and never activated, because the gate stayed off and the feature was eventually removed.

That correction does not weaken the finding; it sharpens the two lessons. The first is the design one: if a region's identity is derived from a value the untrusted side supplies, no amount of permission bookkeeping on top of it is sound, because the attacker picks which permission applies to which pointer. The second is the process one: a patch that lands in your area is not a patch for your bug — but here it *was* the patch for the bug, shipped as a side effect of hardening something else, and the write-up's own author read it as unrelated. Both readings were reasonable from the diff; only the check's body settles it.

## What this is worth as a vlog episode

It is the cleanest "unsafe Rust in a consensus runtime" story in this corpus, and it needs no victims to land: the tension is a design decision (stop copying) creating a trust boundary (the program's own pointer) that nobody validated, and the payoff is a chain from "write 8 bytes into my own AccountInfo" to "control the validator". The beat that makes it teachable is the middle: the exploit that *failed*, and the realisation that permission checks do not matter if you can make the lengths disagree. That is the same move as an off-by-one into a heap overflow, thirty years older than Solana.
