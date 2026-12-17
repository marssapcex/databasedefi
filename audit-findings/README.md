# Audit findings — pre-patch vulnerable source, vendored and explained

This corpus is the companion to [`../evm-hack-analyses`](../evm-hack-analyses): that folder records incidents that happened, this folder records the **code that was wrong before the patch** — the exact pre-patch source, the exact post-patch source, the upstream diff, and a write-up of why the code failed.

The point is training material: real, verbatim, buggy source next to its fix, with the arithmetic and the call path spelled out. Findings are chain-agnostic (C++, Rust, Go, Solidity) — the analysis corpus is EVM-only, this one is not.

## Index

| Finding | Project | Version affected | Fixed in | Class | Severity | Patch |
|---|---|---|---|---|---|---|
| [`xrpld-3.4.0-payment-overflow`](xrpld-3.4.0-payment-overflow/README.md) | XRP Ledger (`xrpld`) | ≤ 3.4.0 | 3.4.1 | signed 64-bit overflow in an unchecked aggregate + invariant with the same-width accumulator → 18.45 trillion XRP minted in one payment | critical | [`fix.patch`](xrpld-3.4.0-payment-overflow/fix.patch) |
| [`xrpld-3.4.0-batch-inner-wrapper`](xrpld-3.4.0-batch-inner-wrapper/README.md) | XRP Ledger (`xrpld`) | 3.3.0–3.4.0 (`BatchV1_1`) | 3.4.1 + `fixBatchV1_2` | unvalidated wrapper field on Batch inner transactions → permanent malformed records, version-dependent validity | low → pre-activation blocker | [`fix.patch`](xrpld-3.4.0-batch-inner-wrapper/fix.patch) |

## Layout of a finding

- `README.md` — the write-up: code map, root cause, exploit path, why the guards failed, the fix
- `meta.json` — provenance: repository, tags, commits, licence, SHA-256 of every vendored file
- `fix.patch` — the upstream diff; applies to the vulnerable tag with `patch -p1`
- `vulnerable/<path>` — verbatim pre-patch files, at their original repository paths
- `fixed/<path>` — verbatim post-patch files, at the same paths

Rules that keep this corpus usable:

1. **Verbatim only.** No reformatting, no trimming, no re-typing. Files are copied from a released tag tarball or a commit and checked by hash (`meta.json`).
2. **Both sides.** `vulnerable/` and `fixed/` must contain the same relative paths; `fix.patch` must apply to `vulnerable/` and reproduce `fixed/` exactly. Verify before committing.
3. **Provenance.** Naming a tag is not enough — record the tag, the commit it points to, the tarball URL, the retrieval date and the licence.
4. **Call path, not just the line.** A finding explains how attacker input reaches the defect (entry point → arithmetic → state write) and which guard was supposed to stop it.
5. **Numbers.** Where the bug is arithmetic, show the boundary: type width, per-object cap, object-count cap, and the smallest input that crosses the boundary.
6. **Fix mechanics.** Which lines changed, what the new failure mode is (reject, clamp, dry path), and whether the fix had to be gated (amendment, feature flag) — and why.
7. **Generalisation.** A short "what to grep for / what to ask" section, so the finding transfers to other codebases.
8. No fenced code blocks in `README.md`: the code lives in `vulnerable/` and `fixed/` as real files, referenced by `path:line`. Inline `code` spans are fine.

Start a new finding from [`_template`](_template/README.md): copy it to `<project>-<version>-<slug>/`, fill the metadata table, drop the files in, generate the patch, then add a row to the index above.

## How a patch is generated and verified

From a directory holding both extracted trees (`xrpld-3.4.0/`, `xrpld-3.4.1/`):

`diff -u --label a/<path> --label b/<path> xrpld-3.4.0/<path> xrpld-3.4.1/<path>`, each block prefixed with `diff --git a/<path> b/<path>`.

Then verify: copy the vulnerable tree, `patch -p1 < fix.patch`, and `cmp` every touched file against the fixed tree. A patch that does not reproduce the fixed tree byte-for-byte is not committed.

## Sources of pre-patch code

- Released tags of open-source node software (`codeload.github.com/<org>/<repo>/tar.gz/refs/tags/<tag>`).
- The upstream fix commit itself: `git show <sha>` carries the removed lines, i.e. the vulnerable code.
- Published disclosure reports and researcher write-ups, for the exploit narrative and the impact assessment.
