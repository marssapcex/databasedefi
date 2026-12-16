# 2022-03 — Redacted Cartel (wxBTRFLY): `transferFrom` reads the sender→recipient allowance and writes the sender→operator allowance, so `transferFrom(Alice, X, 0)` steals Alice's approval

**Incident summary:** **Redacted Cartel**'s **`wxBTRFLY`** (`0x186E55C0BebD2f69348d94C4A27556d93C5Bd36C`) is a wrapped version of **xBTRFLY** with a **custom `transferFrom` approval implementation** (inside a `FrozenToken` contract). The function **mangled the allowance bookkeeping**: instead of reading and writing the allowance from **sender → operator (`msg.sender`)**, it **read the allowance from sender → *recipient*** and **wrote the sender → operator allowance**. Concretely, in `transferFrom(from, to, amount)`: it consumed/checked `_allowance(from, to)` but set `_approve(from, msg.sender, _allowance(from, to) - amount)` — so by calling `transferFrom(Alice, aliceContract, 0)` the attacker (**Bob**) caused the contract to write `_approve(Alice, Bob, allowance(Alice, aliceContract) - 0)` — i.e. **Bob inherits Alice's entire allowance**. Then Bob simply calls `transferFrom(Alice, Bob, 1000)` and **steals all of Alice's wxBTRFLY**. **Whitehat Tommaso Pifferi** submitted the vulnerability via **Immunefi on 11 January 2022**; it was rated **critical** (it would have allowed an attacker to assign a user's allowance to themselves, stealing the user's funds), with **just under $6M** at risk. Redacted **patched the bug and paid the whitehat $560,000** for the find. The new token version removed the `FrozenToken` contract containing the vulnerable `transferFrom`; wxBTRFLY now relies on the **OpenZeppelin ERC-20 implementation**. The registry PoC (`2022-03-RedactedCartel_exp`, fork block **13,908,185**) reproduces the exploit: Bob takes Alice's full **89.011 wxBTRFLY** balance. Note: no user funds were lost — this was a paid, responsibly disclosed bug before any exploitation.

| Field | Value |
|---|---|
| Date | Disclosed via Immunefi 11 January 2022; Bugfix Review 28 March 2022; fork block **13,908,185** |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `wxBTRFLY` — `0x186E55C0BebD2f69348d94C4A27556d93C5Bd36C` (custom `FrozenToken.transferFrom` approval logic) |
| Attacker (PoC) | Bob (address B) vs Alice (address A): PoC transfers Alice's full **89.011 wxBTRFLY** to Bob |
| Attack tx | — (no live exploit: responsibly disclosed whitehat find) |
| Loss | **$0 lost** — "funds at risk: just under $6 million"; **$560,000 whitehat bounty** paid via Immunefi |
| Bug class | Faulty custom `transferFrom` — the non-standard ERC20 approval/transfer logic mangles the allowance/owner/spender relationship so that an operator can redirect an *existing* allowance to a third party |

## Sources (analysis articles)

1. **Immunefi** — *Redacted Cartel Custom Approval Logic Bugfix Review*, 28 March 2022 — <https://medium.com/immunefi/redacted-cartel-custom-approval-logic-bugfix-review-9b2d039ca2c5>

> The section below is a full English rewrite of the article (facts, figures and addresses preserved; wording are our own). The original at the link above is the authoritative text.

---

## 1. Immunefi — "Redacted Cartel Custom Approval Logic Bugfix Review" (rewrite)

Whitehat **Tommaso Pifferi** submitted a vulnerability in **Redacted Cartel** via **Immunefi on January 11**. The vulnerability was rated **critical** because it would have allowed a malicious attacker to **assign a user's allowance to themselves**, enabling the attacker to steal that user's funds. **Funds at risk were just under $6 million.** Redacted **patched the bug and paid the whitehat $560,000** for his find.

The vulnerability consisted of a **faulty implementation of standard ERC-20 functions** in REDACTED's **wxBTRFLY** token, a wrapped version of xBTRFLY. It was also inside the **`transferFrom`** function, but the issue was different: it allowed an attacker to **take somebody else's allowance and assign it to the attacker** so they could steal funds from the user. Instead of reading *and writing* the allowance/approval from the **sender to the operator (`msg.sender`)**, the function **reads the allowance from the sender to the *recipient*** and **writes the sender→operator (`msg.sender`) allowance**. This means that whenever `transferFrom` is called, the recipient's approval minus the amount sent is what gets written into the sender→operator slot. That could be exploited so a hacker could steal money from users and send it to an address of theirs:

1. Alice has **1000 wxBTRFLY** and approves her contract to spend 1000 wxBTRFLY on her behalf.
2. **Bob calls `wxBTRFLY.transferFrom(Alice, aliceContract, 0)`.** No transfer happens, but due to the allowance bug, **Bob gets an allowance for Alice's money equal to 1000 wxBTRFLY**.
3. **Bob calls `wxBTRFLY.transferFrom(Alice, bob, 1000)` and steals all the funds from Alice.**

The new token version removed the **`FrozenToken` contract** which contained the vulnerable `transferFrom` function. Now wxBTRFLY relies on the ERC-20 implementation from **OpenZeppelin**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-RedactedCartel_exp` reproduces the bug on a mainnet fork at block **13,908,185**:

- With Alice holding **89.011 wxBTRFLY** and having approved some spender, Bob calls `transferFrom(Alice, spender, 0)` to plant Alice's allowance on **Bob's own** allowance slot, then `transferFrom(Alice, Bob, 89.011…)` to move Alice's entire balance to Bob.
- Registry notes: contract `wxBTRFLY` `0x186E55C0BebD2f69348d94C4A27556d93C5Bd36C`; **no live exploit** — responsibly disclosed via Immunefi (11 January 2022), patched, **$560,000 bounty** paid, "funds at risk just under $6 million".
