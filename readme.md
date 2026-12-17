# EVM hack analyses + pre-patch audit findings

This repository hosts two security-research corpora. The protocol contracts, tests, specs and deploy tooling that previously lived here have been removed from this branch (they remain in the git history and on `tranches`/`main`).

| | Corpus | Contents | Size |
|---|---|---|---|
| 1 | [`evm-hack-analyses/`](evm-hack-analyses/README.md) | incident write-ups, one folder per hack — what happened, why the code broke, what it cost | **982** incidents, `2017-07` → `2026-12` |
| 2 | [`audit-findings/`](audit-findings/README.md) | pre-patch vulnerable source, vendored verbatim next to its fix, with a code-level write-up | grows per finding |

## 1. Incident analyses — `evm-hack-analyses/`

One folder per incident: `evm-hack-analyses/<YYYY-MM>-<Project>_<suffix>/analysis.md`.

Each analysis contains: `# YYYY-MM — Project: one-line root cause` · **Incident summary** · Loss / bug-class line · a `Field | Value` table (Date, Chain / block, Vulnerable contract, Victim / pool, Attacker, Attacker contract, Attack tx, Loss, Bug class) · `## Sources (analysis articles)` · the registry write-up the analysis was built from · `## Addendum` with the reproduction numbers.

Coverage by year (2025 and 2026 have their own sections in the index): 2017–2018: 5 · 2020: 9 · 2021: 37 · 2022: 129 · 2023: 219 · 2024: 193 · 2025: 166 · 2026: 224 — **982 total**.

## 2. Audit findings — `audit-findings/`

One folder per finding: `audit-findings/<project>-<version>-<slug>/`, containing the write-up, `meta.json` provenance, `fix.patch`, and both trees verbatim:

- `README.md` — code map, root cause, exploit path and the fix, in prose
- `vulnerable/<path>` — exact pre-patch source, verbatim
- `fixed/<path>` — exact post-patch source, same paths
- `fix.patch` — applies to `vulnerable/` with `patch -p1` and reproduces `fixed/` byte-for-byte
- `meta.json` — repository, tags, commits, licence and the SHA-256 of every file

This corpus is chain-agnostic on purpose — a defect in a C++ node binary teaches the same arithmetic and validation lessons as one in Solidity. Current findings:

- `xrpld-3.4.0-payment-overflow` — an unchecked 64-bit aggregate in the XRP Ledger payment engine, plus an invariant carrying the same-width accumulator: 18.45 trillion XRP creatable in one payment, dormant since 2015, fixed in `xrpld` 3.4.1 (2026-09-25).
- `xrpld-3.4.0-batch-inner-wrapper` — Batch inner transactions accepted with a non-canonical wrapper field, giving version-dependent validity; fixed by the `fixBatchV1_2` amendment.

## Conventions

- Every analysis folder maps 1:1 to a row in [`evm-hack-analyses/README.md`](evm-hack-analyses/README.md); counts must stay equal (folders = rows = `analysis.md` files).
- No fenced code blocks inside `analysis.md` or in the audit `README.md` files — figures, snippets and identifiers are inline so they render on GitHub and in plain text. Real source lives in the vendored `vulnerable/` and `fixed/` trees.
- Loss, date and chain in an analysis are taken from the registry write-up; unknown fields are marked as such rather than guessed.
- Vendored source is copied byte-for-byte from a released tag or commit, hashed in `meta.json`, and the patch must be verified against the fixed tag before it is committed.
