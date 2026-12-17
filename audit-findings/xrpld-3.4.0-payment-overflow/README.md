# Payment engine: unchecked 64-bit XRP aggregate → 18.45 trillion XRP created in one payment

Pre-patch source study. The vulnerable tree is vendored verbatim in `vulnerable/`, the post-patch tree in `fixed/`, and the upstream diff in `fix.patch` (applies cleanly to the 3.4.0 tag and reproduces the 3.4.1 files byte-for-byte).

| Field | Value |
|---|---|
| Finding ID | `XRPL-2026-09-PAYOVERFLOW` |
| Project | XRP Ledger — `xrpld` (formerly `rippled`), XRPLF |
| Components | payment engine order-book strand accounting; `XRPNotCreated` invariant |
| Chain | XRP Ledger (C++ node software, not EVM) |
| Severity | Critical |
| Bug classes | CWE-190 signed 64-bit integer overflow (undefined behaviour that wraps in released binaries) · CWE-1173/CWE-754 safety-check bypass (invariant accumulates with the same width) · CWE-682 incorrect calculation |
| Affected | `xrpld` 3.4.0 and every earlier release carrying the 2015 payment engine (order-book code written Nov 2015; invariant added Feb 2017) |
| Fixed | `xrpld` 3.4.1, released 2026-09-25 (first deliberate bypass of the amendment process in ten years) |
| Upstream fix | commit `578224f2e6395d1beb80b945c21b18a0bc824f1b` — "fix: Assorted integer-arithmetic hardening in the payment engine and ledger helpers" |
| Reported | 2026-09-22 through the XRPL Bug Bounty program by Veria Labs (Cayden Liao), found by an AI agent on 2026-09-21 |
| Disclosed | 2026-10-09 (XRPL vulnerability disclosure report); researcher write-up 2026-10-10 |
| Bounty | $250,000, the program maximum — largest known payout for an AI-discovered vulnerability |
| Exploited on mainnet | No evidence; RippleX reproduced it on a standalone server and confirmed the minted XRP was spendable |
| Max theoretical mint | 18,446,744,073,709.551872 XRP per transaction (2^64 drops + 256 drops) = 184× the 100 billion XRP genesis supply |

## 1. TL;DR

A payment that consumes order-book offers totals the per-offer XRP amounts with `std::accumulate` and no overflow check. Each offer is settled individually at its true amount inside `consumeOffer()`, but the figure charged to the buyer is the aggregate — which wraps when it passes 2^63. Two hundred and fifty-six offers that each ask for 2^56+1 drops total 2^64+256 drops, so the buyer is charged 256 drops while the 256 maker accounts are credited 2^56+1 drops each, handing them 18.45 trillion XRP.

The `XRPNotCreated` invariant — the last line of defence against minting — cannot see it: its own accumulator is `std::int64_t drops_`, and the net change of 2^64 − fee wraps to −fee, which is exactly what an ordinary fee-burning transaction looks like. `finalize()` rejects only a *positive* net (`if (drops_ > 0)`), so the ledger commits.

## 2. Code map (tag 3.4.0, i.e. vulnerable)

| Symbol / behaviour | Location in the upstream tree | Vendored copy |
|---|---|---|
| `sum()` — totals the saved per-offer amounts of one strand with `std::accumulate` | `src/libxrpl/tx/paths/BookStep.cpp:1056-1066` | `vulnerable/src/libxrpl/tx/paths/BookStep.cpp` |
| Call sites that put the aggregate into the step result | `BookStep.cpp:1102`, `:1131`, `:1239` | same file |
| `kMaxOffersToConsume = 1000` (one traversal can consume up to 1,000 offers) | `BookStep.cpp:62`, used at `:718`, `:1156`, `:1336` | same file |
| `XRPAmount` value type `std::int64_t drops_` and unchecked `operator+=` | `include/xrpl/protocol/XRPAmount.h:28-31`, `:82-101` | `vulnerable/include/xrpl/protocol/XRPAmount.h` |
| Second, identical `sum` lambda over strands | `include/xrpl/tx/paths/detail/StrandFlow.h:649-657`, used at `:752`, `:754`, `:789`, `:790` | `vulnerable/include/xrpl/tx/paths/detail/StrandFlow.h` |
| `XRPNotCreated::drops_` accumulator | `include/xrpl/tx/invariants/InvariantCheck.h:140-142` | `vulnerable/include/xrpl/tx/invariants/InvariantCheck.h` |
| `XRPNotCreated::visitEntry()` — signed 64-bit `+=` / `-=` per ledger entry | `src/libxrpl/tx/invariants/InvariantCheck.cpp:133-203` | `vulnerable/src/libxrpl/tx/invariants/InvariantCheck.cpp` |
| `XRPNotCreated::finalize()` — the only test is `drops_ > 0` | `InvariantCheck.cpp:205-227` | same file |
| Per-account supply cap the attacker had to work around | `include/xrpl/protocol/SystemParameters.h:28-42` (`kInitialXrp = 100'000'000'000 * kDropsPerXrp`, `isLegalAmount()`) | not vendored — one-screen header, linked below |

## 3. Defect A — the aggregate is added without a range check

`BookStep::sum()` is nine lines. Its whole body after the empty-collection case is one expression:

`return std::accumulate(col.begin() + 1, col.end(), *col.begin());`

`std::accumulate` folds with `operator+=` on `XRPAmount`. That operator is a bare add on the private `std::int64_t drops_`:

`XRPAmount& operator+=(XRPAmount const& other) { drops_ += other.drops(); return *this; }`

Nothing in the type, in `sum()`, or in the caller checks whether the running total is still representable. `TIn` is `XRPAmount` for an XRP-input strand, so a payment that walks many XRP offers accumulates in a signed 64-bit integer whose ceiling is 2^63−1 drops ≈ 9.22e18 drops ≈ 9.22 trillion XRP.

Signed overflow is undefined behaviour in C++, so the failure mode is build-dependent: a `-ftrapv`-style build would abort (turning the bug into a trivial node-crash DoS), the shipped release binaries wrap silently — which is what makes the mint work rather than the node die.

`StrandFlow.h:649` holds a second copy of the same helper for strand-level totals, so both the per-step accounting and the cross-strand accounting shared the defect.

## 4. Defect B — the invariant that should have caught it uses the same arithmetic

`XRPNotCreated` exists for exactly this class of bug. It visits every modified ledger entry, subtracts the XRP that was in the "before" version, adds the XRP in the "after" version, and `finalize()` fails the transaction if the net is positive:

- accumulator: `std::int64_t drops_ = 0;` (`InvariantCheck.h:142`)
- per-entry updates: `drops_ -= (*before)[sfBalance].xrp().drops();` … `drops_ += (*after)[sfBalance].xrp().drops();`
- the verdict: `if (drops_ > 0) { JLOG(j.fatal()) << "Invariant failed: XRP net change was positive: " ... return false; }`

The invariant inspects the *net* change of the whole transition, not the individual credits. The attacker's credits sum to 2^64+256 drops while the buyer's debit is 256 drops, so the true net change is 2^64 − fee drops. Folded into an `int64`, that is −fee: a normal, slightly fee-burning transaction. The invariant therefore returns success and the ledger — with 18.45 trillion fresh XRP spread over 256 accounts — is validated and committed.

This is the reusable lesson: an invariant is only a defence if its accumulator is at least as wide as the sum of the state deltas it consumes. Here the monitor and the monitored code shared the same 64-bit blind spot, so the bug needed *both* fixes; each alone is unreachable (an overflowing `BookStep` alone is rejected by the invariant, and an overflowing invariant alone cannot be triggered).

## 5. Why the specific numbers work

| Constant | Value | Why it matters |
|---|---|---|
| `kInitialXrp` | 100,000,000,000 XRP = 1e17 drops = 2^56.47 | Caps a single offer's ask and a single account's balance |
| `std::int64_t` max | 9,223,372,036,854,775,807 drops = 2^63−1 | The ceiling the aggregate ignores |
| `kMaxOffersToConsume` | 1,000 offers per strand | Upper bound on how many amounts one traversal can sum |
| Offers used in the PoC | 256 | Power of two, so the wrap lands exactly on a usable value |
| Ask per offer | 2^56 + 1 drops | Largest order that is still legal per offer, plus a 1-drop nudge |
| Aggregate | 256 × (2^56+1) = 2^64 + 256 drops | ≡ 256 drops mod 2^64 |
| Charged to buyer | 256 drops (+ fee) | The wrapped total — this is what `sum()` returns |
| Credited to makers | 2^64 + 256 drops = 18,446,744,073,709.551872 XRP | Every maker is paid its own true amount |

The "+1" matters: without it the aggregate would be exactly 2^64 and wrap to 0 (a path-dry / zero-charge edge), while 2^64+256 wraps to a clean, spendable 256 drops. The mint is 184.467… times the genesis supply, and it is repeatable — a second 256-account cohort multiplies it.

The per-account cap (no account may hold more than `kInitialXrp`) is *not* violated by any single credit: each maker receives 2^56+1 drops ≈ 72 million XRP, well under the cap. That is why the loot has to stay split across 256 accounts — the aggregate is over supply, but the cap is enforced per account.

## 6. Exploit chain as executed in the PoC

1. Fund 256 attacker-controlled accounts plus one buyer account (a few hundred XRP of account/offer reserves, all refundable).
2. Issue a worthless token and list 256 offers, each selling one unit of it for 2^56+1 drops of XRP. All 256 offers are individually valid and all sit at the bottom of the book, below any real liquidity.
3. Submit a single payment from the buyer account that consumes the whole strand (256 ≤ `kMaxOffersToConsume` = 1,000, so one traversal reaches all of them).
4. Inside the strand, each offer is settled at its true amount by `consumeOffer()` — makers are credited 2^56+1 drops each — while `sum(savedIns)` returns the wrapped 256 drops, which becomes the buyer's charge.
5. `XRPNotCreated` folds the deltas into `int64`: `2^64 − fee ≡ −fee`, indistinguishable from a fee burn, so `finalize()` passes; the ledger commits.
6. The 256 accounts now hold 18.45 trillion spendable XRP; a follow-up payment spends it like any other XRP (verified by RippleX on a standalone server).

No validator, no special access, no mempool position and no key compromise is needed: after setup it is an ordinary signed transaction.

## 7. Guards that existed, and why each failed

| Guard | Intended role | Why it did not fire |
|---|---|---|
| `std::accumulate` + `XRPAmount::operator+=` | total the strand | no range check at all; UB that wraps in release builds |
| `XRPNotCreated` invariant | reject any transaction that creates XRP | same 64-bit accumulator; net 2^64 − fee wraps to −fee; only `drops_ > 0` is rejected |
| per-account balance cap (`isLegalAmount` / `kInitialXrp`) | keep any holder under total supply | each credit is 2^56+1 drops ≈ 72M XRP, far under the cap; the mint is spread over 256 accounts |
| offer quality / path finding | offer book sanity | the malformed offers are priced below all real liquidity, so normal payments and path finding never reach them (and cannot be made to) |
| amendment/activation gates | slow rollout of risky changes | the fix had to skip them: publishing the patch with a two-week vote would have advertised the mint while it still worked |

## 8. The fix as shipped in `xrpld` 3.4.1

| Change | File | Effect |
|---|---|---|
| new `checkedAdd()` / `checkedSub()` helpers with compile-time tests | `include/xrpl/basics/MathUtilities.h` | exact signed-64 addition, returns `std::nullopt` on overflow |
| new `checkedStepAddOpt()` / `checkedStepAdd()` for amount types | `include/xrpl/tx/paths/detail/Steps.h` | dispatches on `XRPAmount` / `MPTAmount` / `IOUAmount`; unknown amount types fail to compile instead of falling back to unchecked addition; `checkedStepAdd` throws `FlowException(tecPATH_DRY)` |
| `BookStep::sum()` folds with `checkedStepAdd` | `src/libxrpl/tx/paths/BookStep.cpp` | an overflowing strand total becomes a dry path — the payment fails cleanly, nothing is minted |
| `StrandFlow.h` `sum` lambda returns `std::optional` and callers bail with `tecPATH_DRY` | `include/xrpl/tx/paths/detail/StrandFlow.h` | same for cross-strand totals (`remainingOut`, `remainingIn`, `actualOut`, `actualIn`) |
| `drops_` widened to `boost::multiprecision::int128_t` | `include/xrpl/tx/invariants/InvariantCheck.h` | the invariant can now see through a 64-bit wrap; comment in `InvariantCheck.cpp` records why |
| checked debit before crediting in `accountSendMultiIOU()` | `src/libxrpl/ledger/helpers/TokenHelpers.cpp` | defensive hardening of another many-account balance path (not reachable today) |

`fix.patch` in this folder is the complete upstream diff for these files; apply it with `patch -p1` or `git apply -p1` inside a 3.4.0 checkout and the eight files match the 3.4.1 tag exactly (verified).

Because the payment fix changes transaction-processing rules, it shipped *outside* the amendment process — the first deliberate bypass in over ten years — trading a mixed-version window for not publishing a live mint.

## 9. How to reproduce / verify a similar bug

- Build `xrpld` 3.4.0, run a standalone server, and submit the 256-offer construction; the balance of the maker accounts increases while the buyer is debited 256 drops.
- The upstream unit-test framework reproduces the arithmetic without a network: create the offers with `offer()` helpers, submit the payment, then assert the makers' balances. `src/test/app/` shows the harness patterns; the 3.4.1 release deliberately ships no regression test for this code path (that would publish the exploit), which is itself a useful reminder when reading patch diffs for training data: the *absence* of a test next to an arithmetic hardening commit is a signal.
- To observe the wrap deterministically in isolation, feed `sum()` a `flat_multiset<XRPAmount>` whose entries sum past `INT64_MAX` — no ledger required.

## 10. Detection recipes that generalise

1. Grep every fold over an amount type: `std::accumulate`, `boost::accumulate`, `std::reduce`, hand-rolled `+=` loops — flag any that does not use a checked or wider accumulator.
2. Treat any `operator+=` on a fixed-width money type as unchecked until proven otherwise; look for a `checkedAdd`/`SafeMath` analogue and whether it is used at *every* aggregation site.
3. Assume the aggregate, not the individual transfer, is what gets charged: verify that the total used for debiting is derived from the same checked quantity that was credited.
4. Audit invariants as code, not as intentions: check the width, signedness and unit of the accumulator against the sum of all deltas it consumes, and check what predicate the finalizer uses (`> 0`, `!= 0`, tolerance?).
5. Check the per-object cap and the mass-of-objects cap together: a per-account limit does not bound an aggregate that can be split over N accounts — compute `N_max × cap` and compare with the type's ceiling.
6. Prefer `-ftrapv`/UBSan in CI for arithmetic-heavy code: it converts silent wraps into loud findings.

## 11. Timeline

| When | What |
|---|---|
| Nov 2015 | order-book/payment-engine code with the unchecked strand total is written |
| Feb 2017 | `XRPNotCreated` invariant added, on the same unchecked 64-bit arithmetic |
| 2026-09-21 | Veria Labs' AI agent flags the mint against `rippled` |
| 2026-09-22 | working PoC on a local network; reported to the XRPL Bug Bounty program (rated Major); RippleX reproduces it, confirms spendability, raises to critical |
| 2026-09-23 | fix merged into the 3.4.1 release branch (reviewed by Mayukha Vadari, Valentin Balaschenko, Bart Thomee) |
| 2026-09-25 | `xrpld` 3.4.1 released; >80% of default-UNL validators upgrade the same day; payment fix active immediately |
| 2026-10-08 | $250,000 maximum bounty paid |
| 2026-10-09 | public vulnerability disclosure report published |
| 2026-10-10 | upstream source for 3.4.1 published; Veria Labs technical write-up |

## 12. Sources and links

Primary:
- Upstream repository (renamed from `rippled` to `xrpld`): https://github.com/XRPLF/xrpld
- **Full vulnerable source tree, tag 3.4.0**: https://github.com/XRPLF/xrpld/tree/3.4.0 — tarball: https://codeload.github.com/XRPLF/xrpld/tar.gz/refs/tags/3.4.0
- **Full fixed source tree, tag 3.4.1**: https://github.com/XRPLF/xrpld/tree/3.4.1 — tarball: https://codeload.github.com/XRPLF/xrpld/tar.gz/refs/tags/3.4.1
- **Fix commit**: https://github.com/XRPLF/xrpld/commit/578224f2e6395d1beb80b945c21b18a0bc824f1b
- The vulnerable nine lines: https://github.com/XRPLF/xrpld/blob/3.4.0/src/libxrpl/tx/paths/BookStep.cpp#L1056-L1066
- `XRPAmount::operator+=`: https://github.com/XRPLF/xrpld/blob/3.4.0/include/xrpl/protocol/XRPAmount.h#L82-L101
- The invariant accumulator: https://github.com/XRPLF/xrpld/blob/3.4.0/include/xrpl/tx/invariants/InvariantCheck.h#L140-L142
- `visitEntry` / `finalize`: https://github.com/XRPLF/xrpld/blob/3.4.0/src/libxrpl/tx/invariants/InvariantCheck.cpp#L133-L227
- Second `sum` lambda: https://github.com/XRPLF/xrpld/blob/3.4.0/include/xrpl/tx/paths/detail/StrandFlow.h#L649-L657
- Per-account cap: https://github.com/XRPLF/xrpld/blob/3.4.0/include/xrpl/protocol/SystemParameters.h#L28-L42
- Fixed `checkedAdd` helpers: https://github.com/XRPLF/xrpld/blob/3.4.1/include/xrpl/basics/MathUtilities.h
- Fixed `checkedStepAdd`: https://github.com/XRPLF/xrpld/blob/3.4.1/include/xrpl/tx/paths/detail/Steps.h

Disclosure and research:
- XRPL vulnerability disclosure report, 2026-10-09: https://xrpl.org/blog/2026/vulnerabilitydisclosurereport-bug-20261009
- `xrpld` 3.4.1 release notes: https://xrpl.org/blog/2026/xrpld-3.4.1
- Veria Labs, "The biggest hack in crypto history that never happened" (2026-10-10): https://verialabs.com/blog/biggest-hack-in-crypto-history/
- Invariant checking explained: https://xrpl.org/docs/concepts/consensus-protocol/invariant-checking
- Press: https://www.tokenpost.com/news/technology/30033 · https://cryptoslate.com/ai-discovers-xrp-ledger-flaw-that-could-mint-18-trillion-tokens-and-put-94-billion-market-at-risk/ · https://cointelegraph.com/news/xrp-ledger-defends-emergency-patch-for-unlimited-xrp-bug · https://www.cryptotimes.io/2026/10/12/zachxbt-slams-250k-bounty-for-xrp-ledger-bug-that-could-have-minted-18-trillion-xrp/

## 13. Provenance and licence

Both trees were downloaded from the `codeload.github.com` tag tarballs for 3.4.0 and 3.4.1 and the files below were copied byte-for-byte, unmodified. `xrpld` is ISC-licensed; each vendored file keeps its original header and is included for security research and model training, with the repository and tag recorded in `meta.json` (which also holds the SHA-256 of every file here).

Vendored from tag 3.4.0 (vulnerable) and tag 3.4.1 (fixed):
`src/libxrpl/tx/paths/BookStep.cpp` · `include/xrpl/tx/paths/detail/StrandFlow.h` · `include/xrpl/tx/paths/detail/Steps.h` · `include/xrpl/tx/invariants/InvariantCheck.h` · `src/libxrpl/tx/invariants/InvariantCheck.cpp` · `include/xrpl/protocol/XRPAmount.h` · `include/xrpl/basics/MathUtilities.h` · `src/libxrpl/ledger/helpers/TokenHelpers.cpp`
