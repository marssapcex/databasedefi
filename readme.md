# EVM hack analyses + pre-patch audit findings

This repository hosts two security-research corpora. The protocol contracts, tests, specs and deploy tooling that previously lived here have been removed from this branch (they remain in the git history and on `tranches`/`main`).

| | Corpus | Contents | Size |
|---|---|---|---|
| 1 | [`evm-hack-analyses/`](evm-hack-analyses/README.md) | incident write-ups, one folder per hack — what happened, why the code broke, what it cost | **982** incidents, `2017-07` → `2026-12` |
| 2 | [`audit-findings/`](audit-findings/xrp/audit.md) | write-up, vulnerable source and PoC, copied verbatim | 8 projects (`xrp`, `zkfreebug`, `jolt`, `aleo`, `injective`, `liquid`, `nomic`, `chainflip`) |

## 1. Incident analyses — `evm-hack-analyses/`

One folder per incident: `evm-hack-analyses/<YYYY-MM>-<Project>_<suffix>/analysis.md`.

Each analysis contains: `# YYYY-MM — Project: one-line root cause` · **Incident summary** · Loss / bug-class line · a `Field | Value` table (Date, Chain / block, Vulnerable contract, Victim / pool, Attacker, Attacker contract, Attack tx, Loss, Bug class) · `## Sources (analysis articles)` · the registry write-up the analysis was built from · `## Addendum` with the reproduction numbers.

Coverage by year (2025 and 2026 have their own sections in the index): 2017–2018: 5 · 2020: 9 · 2021: 37 · 2022: 129 · 2023: 219 · 2024: 193 · 2025: 166 · 2026: 224 — **982 total**.

## 2. Audit findings — `audit-findings/`

One folder per project, all Markdown: `audit.md` (title, date, src links, the full write-up), `src.md` (the vulnerable source), `poc.md` (every PoC file, verbatim) and, where published, `fix.md` (the real patch). Nothing is rewritten.

- [`audit-findings/xrp`](audit-findings/xrp/audit.md) — XRP Ledger (`rippled`/`xrpld` 3.4.0, fixed 3.4.1, Sep 2026): unchecked 64-bit overflow in the payment engine, chained with the `XRPNotCreated` invariant → 18,446,744,073,709.551872 XRP mintable in one payment. Code and PoC: [src.md](audit-findings/xrp/src.md).
- [`audit-findings/zkfreebug`](audit-findings/zkfreebug/audit.md) — zkSync Lite circuit, Sep 2025 ($200,000, Immunefi): `ChangePubKeyOffchain` with a mismatched `pub_nonce` is still `tx_valid`, so the fee accrues and is credited to the operator while the user is never debited — repeatable because the nonce never increments. PoC: [src.md](audit-findings/zkfreebug/src.md).
- [`audit-findings/jolt`](audit-findings/jolt/audit.md) — Jolt zkVM (a16z), Jul 2026: the Dory ZK verifier never bound the opening point, and sumcheck's Fiat-Shamir ordering let the prover back-solve the hidden output claims — full soundness break in ZK mode (`is_seven(6) == true`), fixed in dory-pcs 0.4.0. Source: [src.md](audit-findings/jolt/src.md) · PoC: [poc.md](audit-findings/jolt/poc.md) · patch: [fix.md](audit-findings/jolt/fix.md).
- [`audit-findings/aleo`](audit-findings/aleo/audit.md) — Aleo / `snarkVM` (`ProvableHQ/snarkVM`, May 2026, $65,000 maximum bounty): the SonicKZG10 batch check squeezed the batch randomizers and challenges out of the Fiat-Shamir sponge before the witness commitments `proof.w` were absorbed, so a prover can predict every coefficient and back-solve the KZG witnesses — any caller forges a Varuna proof, rewriting `credits.aleo::transfer_public` to pay itself from an arbitrary account (unaffected on chain). Source: [src.md](audit-findings/aleo/src.md) · PoC: [poc.md](audit-findings/aleo/poc.md) · patch: [fix.md](audit-findings/aleo/fix.md).
- [`audit-findings/injective`](audit-findings/injective/audit.md) — Injective (injective-core v1.17.0, fixed v1.17.1, Dec 2025): `MsgBatchUpdateOrders.ValidateBasic` validated cancel and limit orders but never the three market-order arrays, so the subaccount ownership check was skipped — any user could submit a market order naming a stranger's subaccount and force-fill it against a worthless token of their own making, draining the victim's USDT (reported >$500M at risk). Source: [src.md](audit-findings/injective/src.md) · PoC: [poc.md](audit-findings/injective/poc.md) · patch: [fix.md](audit-findings/injective/fix.md).
- [`audit-findings/liquid`](audit-findings/liquid/audit.md) — Liquid Network / Elements (Blockstream, Sep 2026, ~$319M): the rangeproof verification cache keyed on a concatenation that never bound the asset commitment and the scriptPubKey (2018), then, after the fix added them without length prefixes, collided across field boundaries — a forged confidential output passed as already-verified on every node holding the matching entry, minting ~4,000 unbacked L-BTC that the federation paid out as 3,996 BTC. Source: [src.md](audit-findings/liquid/src.md) · PoC: [poc.md](audit-findings/liquid/poc.md) · patch: [fix.md](audit-findings/liquid/fix.md).

- [`audit-findings/nomic`](audit-findings/nomic/audit.md) — Nomic / nBTC, exploited 2026-06-25, disclosed 2026-09-09 (~$3.15M): the exported `ibc_deliver` hands raw IBC messages to `Ibc::deliver`, which reaches `send_transfer` without the `raw_transfer` check that the packet sender signed it, and `escrow_coins_execute` never requires `from_account != escrow_address` — so a MsgTransfer whose sender *is* the channel escrow debits and credits the same entry, commits the packet, and makes Osmosis mint 40.650602 nBTC against nothing. One transaction, 25 packets, 74 days before anyone reconciled the reserve. Source: [src.md](audit-findings/nomic/src.md) · evidence: [poc.md](audit-findings/nomic/poc.md) (no public patch exists).
- [`audit-findings/chainflip`](audit-findings/chainflip/audit.md) — Chainflip, 2026-11-21 (~$12.6M): a validator registered with the 20,500 FLIP minimum, never elected, was enough to reach validators over the P2P layer, where a memory-safety flaw in the pinned libzmq 4.3.2 gave code execution and the FROST key shares were copied out — the vaults then paid 133.34425053 BTC, 520.2243399 ETH, 3,249,631.41 USDC and 758,141.33 USDT against valid signatures the protocol never requested. Source: [src.md](audit-findings/chainflip/src.md) · evidence: [poc.md](audit-findings/chainflip/poc.md) · dependency history: [fix.md](audit-findings/chainflip/fix.md) (patch not public).

## Conventions

- Every analysis folder maps 1:1 to a row in [`evm-hack-analyses/README.md`](evm-hack-analyses/README.md); counts must stay equal (folders = rows = `analysis.md` files).
- No fenced code blocks inside `analysis.md` or in the audit `README.md` files — figures, snippets and identifiers are inline so they render on GitHub and in plain text. Real source lives in the vendored `vulnerable/` and `fixed/` trees.
- Loss, date and chain in an analysis are taken from the registry write-up; unknown fields are marked as such rather than guessed.
- Vendored source is copied byte-for-byte from a released tag or commit, hashed in `meta.json`, and the patch must be verified against the fixed tag before it is committed.
