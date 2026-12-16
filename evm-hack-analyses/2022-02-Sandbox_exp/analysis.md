# 2022-02 — The Sandbox LAND: a public `_burn` lets anyone destroy any player's LAND NFTs (found Dec 2021, contracts migrated Jan 2022)

**Incident summary:** The Sandbox is a virtual gaming world on Ethereum (SAND token) where players own and monetise **LAND** NFTs. Its original **LAND** contract (`Land`) exposed an **external/public `_burn`** function whose `from` argument could be set to **any address**. Although the function contained a check `require(from == owner, "not owner")`, the attacker could simply **construct the calldata themselves with `from = owner`** (the function took `from` as a parameter instead of using `msg.sender`); the check compared against the owner but never tied `from` to the caller. So **anyone could burn any player's LAND at will**. The Sandbox team says the vulnerability was **first reported on 25 December 2021**; the contract was patched (with the `_burn` function made **internal**) and the fix audited, and on **28 January 2022** The Sandbox announced a **LAND contract migration** to a new proxy contract (`0x1fc6479bdC7511C6803AFf2f477E0Fd3171606e0`), presumably to allow future upgrades. SlowMist's on-chain investigation found that **someone had already called `_burn` and successfully burned an NFT that did not belong to them** — but there was **no large-scale attack**, so it was likely a **white-hat test**. Loss: **asset-destruction / griefing only** (no funds stolen); the new proxy is `0x50f5474724e0Ee42D9a4e711ccFB275809Fd6d4a` (registry's `Land` contract address). The registry PoC reproduces the burn at block **14,163,041**, burning a victim's 2,762 LAND. SlowMist called the details "still terrifying" — an attacker could have burned a significant amount of LAND.

| Field | Value |
|---|---|
| Date | Reported 25 December 2021; migration announced 28 January 2022; fork block **14,163,041** (Feb 2022) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Land` — `0x50f5474724e0Ee42D9a4e711ccFB275809Fd6d4a` (pre-migration LAND contract; migrated to proxy `0x1fc6479bdC7511C6803AFf2f477E0Fd3171606e0`) |
| Victim (PoC) | `0x9cfA73B8d300Ec5Bf204e4de4A58e5ee6B7dC93C` — held 2,762 LAND |
| Caller (PoC) | `0x6FB0B915D0e10c3B2ae42a5DD879c3D995377A2C` |
| Attack tx | — (no malicious exploit; a test burn was seen on-chain) |
| Loss | **asset destruction / griefing** — arbitrary users' LAND NFTs could be burned; no funds stolen; no large-scale attack observed |
| Bug class | Access control — the internal NFT `_burn` was exposed as an external/public function with no caller check, so anyone can burn any holder's tokens |

## Sources (analysis articles)

1. **SlowMist** — *The Vulnerability behind the Sandbox LAND migration*, 9 February 2022 — <https://slowmist.medium.com/the-vulnerability-behind-the-sandbox-land-migration-2abf68933170>

> The section below is a full English rewrite of the article (facts, figures and addresses preserved; wording is our own). The original article at the link above is the authoritative text.

---

## 1. SlowMist — "The Vulnerability behind the Sandbox LAND migration" (rewrite)

On **January 28, 2022**, The Sandbox publicly announced the migration of its LAND smart contracts due to a discovered vulnerability. The statement did not specify the details, so SlowMist's security team investigated and shared a brief analysis to prevent future attacks.

**Project background.** The Sandbox is a virtual gaming world where players can build, own and monetise their gaming experiences on the Ethereum blockchain using the native token **SAND**.

**The vulnerability.** Even though there is a `require(from == owner, "not owner")` in the function, the **`from` argument can still be constructed by any caller**. This could result in **anyone burning other players' NFTs at will**. SlowMist queried on-chain transaction records and discovered that someone had already performed a `_burn` test — they had successfully burned a piece of NFT that did not belong to them, but no large-scale attacks were found; this could have been a **white-hat test**. The team switched to a **proxy contract** after this update (possibly to make secondary upgrades easier if a problem occurs in future).

The LAND token contract address `0x1fc6479bdc7511c6803aff2f477e0fd3171606e0` is found to have had the `_burn` function modified to **internal**. The Sandbox team confirmed the vulnerability could have caused severe losses for users, but they were able to propose a solution promptly. Even so, the details remain terrifying: an attacker could have used this exploit to burn a significant amount of LAND in The Sandbox.

**Conclusion.** When it comes to securing the metaverse, you can never be too safe. SlowMist suggests projects broaden their security perimeters and conduct routine security audits before and after launch to prevent future attacks.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-02-Sandbox_exp` demonstrates the issue on a mainnet fork at block **14,163,041**:

- The PoC calls the public `_burn` with `from` set to the victim `0x9cfA73B8d300Ec5Bf204e4de4A58e5ee6B7dC93C` (holding **2,762 LAND**), burning tokens the caller does not own — the `require(from == owner, "not owner")` check passes because the caller supplies `from = owner` themselves.
- The team's disclosure: vulnerability **reported 25 December 2021**, fixed and audited; **no malicious user exploited it**; contracts migrated to a proxy (`0x1fc6479b…06e0`) and `_burn` made internal.
- Registry notes: the `Land` contract `0x50f5474724e0Ee42D9a4e711ccFB275809Fd6d4a`; PoC caller `0x6FB0B915D0e10c3B2ae42a5DD879c3D995377A2C`.
