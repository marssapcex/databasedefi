# <one-line root cause in concrete terms — what the code did, what it should have done>

Pre-patch source study. The vulnerable tree is vendored verbatim in `vulnerable/`, the post-patch tree in `fixed/`, and the upstream diff in `fix.patch`.

| Field | Value |
|---|---|
| Finding ID | `<PROJECT>-<YYYY-MM>-<SHORT>` |
| Project | `<project / organisation>` |
| Components | `<module, function, file>` |
| Chain / runtime | `<chain or plain software>` |
| Severity | `<critical / high / medium / low — and whether it was raised or lowered after impact analysis>` |
| Bug classes | `<CWE ids, short names>` |
| Affected | `<versions / tags / commits>` |
| Fixed | `<version, date, amendment or feature flag if any>` |
| Upstream fix | `<commit sha + subject>` |
| Reported | `<date, by whom, through which programme>` |
| Disclosed | `<date>` |
| Funds at risk | `<amount, or "none — the impact was X">` |
| Exploited | `<yes/no + evidence>` |

## 1. TL;DR

Three to six sentences: the defect, the trigger, the consequence, and why the obvious guard did not stop it.

## 2. Code map

| Symbol / behaviour | Location upstream (path:line at the affected tag) | Vendored copy |
|---|---|---|
| `<function>` | `<path:line-line>` | `vulnerable/<path>` |
| … | … | … |

## 3. The defect

The vulnerable expression, quoted exactly, with its line numbers, plus the type/environment facts that make it wrong (width, signedness, rounding, missing check). State what the correct version of the same computation is.

## 4. Why the guard failed

Name every check that should have caught the bug, and for each: what it assumed, and why the attacker's input violates that assumption.

## 5. Reachability and exploit path

Numbered steps from attacker input to the harmful state write. Include what the attacker must control, what it costs, and what is *not* required (privileges, capital, validator access).

## 6. Boundary arithmetic

| Constant | Value | Why it matters |
|---|---|---|
| … | … | … |

Show the smallest input that crosses the boundary and the resulting quantity.

## 7. The fix as shipped

| Change | File | Effect |
|---|---|---|
| … | … | … |

Note whether the fix had to be gated (amendment, feature flag, hard fork) and why that trade-off was taken.

## 8. Detection recipes that generalise

Five or six bullet checks an auditor can run against another codebase.

## 9. Timeline

| When | What |
|---|---|
| … | … |

## 10. Sources and links

Upstream: repository, affected tag tree + tarball, fixed tag tree + tarball, fix commit, the exact file/line links. Disclosure: report, researcher write-up, press.

## 11. Provenance and licence

How the files were obtained (tag tarball, commit), that they are byte-for-byte unmodified, the licence, and a pointer to `meta.json` for the per-file SHA-256 list.
