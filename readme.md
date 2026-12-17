# EVM hack analyses — 2017–2026

This repository hosts the EVM incident analysis corpus only. The protocol contracts, tests, specs and deploy tooling that previously lived here have been removed from this branch (they remain in the git history and on `tranches`/`main`).

| | |
|---|---|
| Analyses | **982** incidents, `2017-07` → `2026-12` |
| Layout | one folder per incident — `evm-hack-analyses/<YYYY-MM>-<Project>_<suffix>/analysis.md` |
| Index | [`evm-hack-analyses/README.md`](evm-hack-analyses/README.md) — one table row per analysis, grouped by year |

## What each analysis contains

`# YYYY-MM — Project: one-line root cause` · **Incident summary** · Loss / bug-class line · a `Field | Value` table (Date, Chain / block, Vulnerable contract, Victim / pool, Attacker, Attacker contract, Attack tx, Loss, Bug class) · `## Sources (analysis articles)` · the registry write-up the analysis was built from · `## Addendum` with the reproduction numbers.

## Coverage by year

2017–2018: 5 · 2020: 9 · 2021: 37 · 2022: 129 · 2023: 219 · 2024: 193 · 2025: 166 · 2026: 224 — **982 total**.

## Tracking incidents in this repo

- Every analysis folder maps 1:1 to a row in [`evm-hack-analyses/README.md`](evm-hack-analyses/README.md); counts must stay equal (folders = rows = `analysis.md` files).
- No fenced code blocks inside `analysis.md` — figures and snippets are inline so they render on GitHub and in plain text.
- Loss, date and chain are taken from the registry write-up; if a field is unknown it is marked as such rather than guessed.
