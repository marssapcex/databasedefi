# `Batch` inner transactions: the wrapper field was never validated → permanent malformed ledger records and a mixed-version liveness risk

Pre-patch source study. The vulnerable tree is vendored verbatim in `vulnerable/`, the post-patch tree in `fixed/`, and the upstream diff (including the new regression tests) in `fix.patch`.

| Field | Value |
|---|---|
| Finding ID | `XRPL-2026-09-BATCHWRAP` |
| Project | XRP Ledger — `xrpld` (formerly `rippled`), XRPLF |
| Components | `Batch` transactor preflight; `STObject` inner-object template machinery |
| Severity | Low as first reported (attackathon F48) → raised to pre-activation blocker once the consensus risk was found |
| Bug classes | CWE-20 improper input validation · CWE-436 interpretation conflict / CWE-1288 inconsistent interpretation of input · consensus divergence between versions |
| Affected | `xrpld` 3.3.0 and 3.4.0 with the `BatchV1_1` amendment (never activated on Mainnet at the time of the finding) |
| Fixed | `xrpld` 3.4.1; new amendment `fixBatchV1_2`, enabled on Mainnet 2026-10-09 |
| Upstream fix | commit `19c94c73f4…` — "fix: Reject Batch inner txs with the wrong wrapper (fixBatchV1_2)" |
| Reported | 2026-09-18 by Denis Angell (XRPL Foundation), after re-verification of Sherlock Attackathon finding F48 |
| Disclosed | 2026-10-09 (XRPL vulnerability disclosure report) |
| Funds at risk | none on chain — the inner transaction still has to be fully valid; the payoff was malformed permanent records and a possible validation stall |
| Exploited | No. BatchV1_1 was never active on Mainnet, so the path was unreachable there |

## 1. TL;DR

XLS-56 (Batch) says each inner transaction must be wrapped in a `RawTransaction` object field. The server never checked that: it only required the wrapper to be *some* object-type field its own build understood. `STObject::applyTemplateFromSField()` silently does nothing when the field has no entry in `InnerObjectFormats`, so any template-less field (`Memo`, `FinalFields`, `NewFields`, `PreviousFields`, `CreatedNode`, `ModifiedNode`, `DeletedNode`, `TransactionMetaData`, …) could stand in for `RawTransaction`, and the Batch would be accepted, applied and recorded.

Two consequences:

1. **Permanent pollution.** A hand-crafted Batch signed with a non-canonical wrapper is valid forever. Every SDK (`xrpl.js`, `xrpl-py`, `xrpl4j`), indexer and explorer that assumes `RawTransaction` breaks on that transaction, and the ledger entry cannot be edited afterwards without invalidating the signature — so the ecosystem would need a permanent carve-out.
2. **Version-dependent validity = consensus risk.** Because "accepted wrapper" meant "any object field this binary defines", two versions could disagree about the same transaction. `xrpld` 3.4.0 removed six object fields that 3.3.0 still had (e.g. `EmittedTxn`). A 3.3.0 node accepts and relays such a Batch; a 3.4.0 node cannot even deserialize it and drops it. On a mixed-version UNL that can stall validation — for the price of one transaction fee.

## 2. Code map (tag 3.4.0, i.e. vulnerable)

| Symbol / behaviour | Location in the upstream tree | Vendored copy |
|---|---|---|
| `Batch::preflight()` — reads the `sfRawTransactions` array, then loops over `getBatchTransactions()` checking uniqueness, nesting, flags, signature fields and per-inner preflight — but never the wrapper's field name | `src/libxrpl/tx/transactors/system/Batch.cpp:217-300` (array at `:239`, loop at `:287`) | `vulnerable/src/libxrpl/tx/transactors/system/Batch.cpp` |
| Second loop over the same inner transactions, signature-validated phase | `Batch.cpp:414-440` (loop at `:425`) | same file |
| `STObject::applyTemplateFromSField()` — a no-op when the field has no `InnerObjectFormats` entry | `src/libxrpl/protocol/STObject.cpp:207-212` | linked below, not vendored |
| `STTx::buildBatchTxns()` — builds inner `STTx`s from `sfRawTransactions`, runs during deserialization where no amendment rules are in scope | `src/libxrpl/protocol/STTx.cpp:598-635` | linked below, not vendored |
| Amendment list where `fixBatchV1_2` is added | `include/xrpl/protocol/detail/features.macro` | `vulnerable/include/xrpl/protocol/detail/features.macro` / `fixed/…` |
| Regression test added with the fix (76 lines) | `src/test/app/Batch_test.cpp` | `vulnerable/src/test/app/Batch_test.cpp` / `fixed/…` |

## 3. Why the check never existed

The Batch format declares `sfRawTransactions` as an array of `RawTransaction` objects. Template application is the only place the type of an inner object is tied to its field name, and it is best-effort:

`SOTemplate const* elements = InnerObjectFormats::getInstance().findSOTemplateBySField(sField); if (elements != nullptr) applyTemplate(*elements);`

If the field is unknown to `InnerObjectFormats`, the function returns without doing anything and the object keeps whatever fields it was deserialized with. Nothing downstream reads the wrapper's `SField`, because the transactor only ever iterated the parsed inner transactions — the field name was dropped during `buildBatchTxns()`.

So the effective validation rule was "the wrapper must be one of the object-type fields this binary happens to define":

- rejected: `Signer`, `BatchSigner`, `SignerEntry`, `Book` — because those fields *do* have templates that reject a transaction-shaped object;
- accepted: `Memo`, `CreatedNode`, `ModifiedNode`, `DeletedNode`, `FinalFields`, `NewFields`, `PreviousFields`, `TransactionMetaData`, and any version-specific field such as `EmittedTxn`.

The usual defence when a field is added or removed is a transactor-level check on that field. No transactor touched the wrapper field, so that defence never applied. The set of accepted inputs therefore drifted with the binary's field table — which is exactly the condition for a cross-version disagreement.

## 4. Exploit path

1. Hand-craft a signed Batch in binary (no SDK or normal workflow can produce one) wrapping one or more inner transactions in a field other than `RawTransaction`.
2. Submit it through the ordinary path. Preflight sees a well-formed array of inner transactions, all individually valid and correctly signed with `tfInnerBatchTxn`, no nested Batch, uniqueness satisfied → accepted, inner transactions applied in full, Batch recorded with a non-canonical wrapper.
3. Data-processing variant: every consumer that assumes `RawTransaction` — SDK type definitions, indexers, explorers, analytics — fails or halts on that record, permanently.
4. Consensus variant: choose a wrapper that one version defines and another does not (e.g. `EmittedTxn`: present in 3.3.0, removed in 3.4.0). Old nodes accept and relay; new nodes fail to deserialize and build their ledger without it. With an old-version UNL majority, validators disagree on ledger contents and validation stalls; at 50/50 or with a new-version majority the dispute thresholds drop the transaction and the attacker simply retries. Cost to the attacker: one fee per attempt.

The attacker gains nothing on chain — this is a liveness and data-integrity bug, not a theft bug, which is why the first report rated it low and why only the cross-version analysis escalated it.

## 5. The fix as shipped in `xrpld` 3.4.1

| Change | File | Effect |
|---|---|---|
| `if (ctx.rules.enabled(fixBatchV1_2) && stx.getFName() != sfRawTransaction) return temMALFORMED;` inside the existing preflight loop | `src/libxrpl/tx/transactors/system/Batch.cpp` | every node rejects any wrapper other than `RawTransaction`, regardless of which fields that build defines |
| new amendment `XRPL_FIX(BatchV1_2, Supported::Yes, VoteBehavior::DefaultYes)` | `include/xrpl/protocol/detail/features.macro` | amendment-gated so the network flips atomically instead of disagreeing mid-upgrade |
| 76 lines of regression tests for wrong-wrapper rejection | `src/test/app/Batch_test.cpp` | the missing test that would have caught F48 |

Two design details worth keeping for training data:

- The check could **not** go in `STTx::buildBatchTxns()`: that runs during deserialization, before any amendment rules are in scope. Amendment-gating forces the check into preflight.
- Gating matters for consensus: before activation every node accepts a known-but-non-canonical wrapper; after activation every node rejects it. There is no window where one node accepts and another rejects *because of the fix* — the version skew is closed by requiring the upgrade.

Operationally, Ripple and other validators pulled their `BatchV1_1` votes (resetting its two-week activation clock), shipped `fixBatchV1_2`, then re-voted `BatchV1_1` yes about 30 minutes behind the fix, so Batch functionality could only activate after the fix did. Both activated on 2026-10-09.

## 6. Detection recipes that generalise

1. For any container-of-signed-objects format, check the *field name* of each element, not just the deserialized payload: canonical-wrapper checks belong in the transactor, explicitly, with a test.
2. Never let "known to the field table" stand in for "allowed here" — template lookup with a silent no-op is an allow-list that changes silently when fields are added or removed.
3. Diff the field tables between adjacent releases and ask which validation depended on them.
4. When a check must be amendment-gated, verify no other code path (deserialization, RPC, mempool relay) makes the same decision outside the gate.
5. Treat non-canonical-but-accepted encodings as permanent: any signed object that reaches the ledger cannot be corrected later, so an input-validation gap is also a data-migration liability.

## 7. Timeline

| When | What |
|---|---|
| Attackathon | finding F48 reported, rated low, believed fixed in the `BatchV1_1` work |
| 2026-09-18 | Denis Angell confirms the fix was incomplete and reports it (public PR `rippled#8248`) |
| 2026-09-21 | downstream impact assessed (SDKs, indexers) |
| 2026-09-22 | Mayukha Vadari identifies the mixed-version consensus halt; severity raised to pre-activation blocker |
| 2026-09-23/24 | `BatchV1_1` votes pulled; fix reviewed and merged into 3.4.1-rc3 |
| 2026-09-25 | `xrpld` 3.4.1 released; `fixBatchV1_2` enters its two-week activation period |
| 2026-10-09 | `fixBatchV1_2` and `BatchV1_1` activate on Mainnet |

## 8. Sources and links

Primary:
- Upstream repository: https://github.com/XRPLF/xrpld
- **Full vulnerable source tree, tag 3.4.0**: https://github.com/XRPLF/xrpld/tree/3.4.0 — tarball: https://codeload.github.com/XRPLF/xrpld/tar.gz/refs/tags/3.4.0
- **Full fixed source tree, tag 3.4.1**: https://github.com/XRPLF/xrpld/tree/3.4.1 — tarball: https://codeload.github.com/XRPLF/xrpld/tar.gz/refs/tags/3.4.1
- **Fix commit**: https://github.com/XRPLF/xrpld/commit/19c94c73f4 (reject wrong wrapper + amendment + tests)
- Vulnerable preflight: https://github.com/XRPLF/xrpld/blob/3.4.0/src/libxrpl/tx/transactors/system/Batch.cpp#L217-L300
- `applyTemplateFromSField`: https://github.com/XRPLF/xrpld/blob/3.4.0/src/libxrpl/protocol/STObject.cpp#L207-L212
- `buildBatchTxns`: https://github.com/XRPLF/xrpld/blob/3.4.0/src/libxrpl/protocol/STTx.cpp#L598-L635
- XLS-56 Batch specification: https://github.com/XRPLF/XRPL-Standards/tree/master/XLS-0056-batch

Disclosure:
- XRPL vulnerability disclosure report, 2026-10-09: https://xrpl.org/blog/2026/vulnerabilitydisclosurereport-bug-20261009
- Earlier Batch removal (Feb 2026 disclosure): https://xrpl.org/blog/2026/vulnerabilitydisclosurereport-bug-feb2026
- `fixBatchV1_2` activation transaction: https://livenet.xrpl.org/transactions/4A3B7683B30BE4E62FA6D8D92BFE9C5CC08627190286360DB42AC6CCDC7D3CD7

## 9. Provenance and licence

Files were copied byte-for-byte from the `codeload.github.com` tag tarballs for 3.4.0 and 3.4.1; `xrpld` is ISC-licensed and each file keeps its original header. `meta.json` records the repository, tags, upstream commits and the SHA-256 of every file in this folder.
