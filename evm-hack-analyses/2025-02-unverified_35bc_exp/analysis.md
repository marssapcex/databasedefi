# 2025-02 — unverified "slot" staking (BSC): `releaseSlot(uint256)` **sends the refund BNB before zeroing the slot's amount and active flag** — the attacker's `fallback()` re-enters `releaseSlot(3)` while it still reads active and pays 0.6 BNB per recursion: 19 nested calls, 18 transfers, 10.2 BNB

**Incident summary:** An **unverified** BNB "slot" staking/lottery contract `0xDE91E6E937Ec344e5a3C800539C41979c2d85278` (BSC) exposes `unlockSlot(uint256)` (`0x6a9787bc`, payable — activate a slot), **`releaseSlot(uint256)`** (`0x2dad6442` — the vulnerable refund), `unstake(uint256)` (`0x2e17de78`), `harvest()` (`0x4641257d`). `releaseSlot` **sends the refund BNB to the caller before it zeroes the slot's recorded amount and active flag** — a checks-effects-**interactions** violation in a "refund" function. The attacker's contract receives the BNB in its `fallback()` and immediately calls `releaseSlot(3)` again on the still-"active" slot; since the slot still reads active and still records its 0.6 BNB amount, the contract pays **0.6 BNB per recursion** using other users' pooled BNB until it runs `OutOfFunds`.

Attack (BSC, block **46,886,078**, **~Feb 22, 2025**, tx `0xd7a61b07ca4dc5966d00b3cc99b03c6ab2cee688fa13b30bea08f5142023777d`; attacker EOA `0xD75652Ada2F6a140f2fFcD7CD20f34C21fbC3fBc`, contract `0x0A2f4DA966319C14Ee4C9f1A2BF04fE738DF3Ce5` (`HelperB`)):
1. deposits **0.6 BNB** via `unlockSlot(3)` — the contract now holds ≈11.19 BNB (10.59 of prior deposits + 0.6);
2. triggers `releaseSlot(3)`: the 0.6 BNB refund hits the attacker's `fallback()`, which re-enters `releaseSlot(3)` — **19 nested calls**, of which **18 actually transfer** 0.6 BNB each = **10.8 BNB**;
3. the 19th hits `OutOfFunds` (balance below 0.6), the recursion unwinds, and only then is the slot marked inactive;
4. attacker ends with 10.8 BNB (started 0.6) — net **+10.2 BNB (~$6,700)**.

**Loss: ~$6,700 (10.2 BNB).** Bug class: **classic reentrancy — checks-effects-interactions violation in a "refund" function (external value transfer before state is cleared)**.

| Field | Value |
|---|---|
| Date | ~22 Feb 2025 (block **46,886,078**) |
| Chain / block | BSC |
| Vulnerable contract | `0xDE91E6E937Ec344e5a3C800539C41979c2d85278` (unverified) |
| Victim | The same contract (~10.61 BNB deposits) |
| Attacker | EOA `0xD75652Ad…3fBc` / contract `0x0A2f4DA9…3Ce5` |
| Attack tx | `0xd7a61b07ca4dc5966d00b3cc99b03c6ab2cee688fa13b30bea08f5142023777d` |
| Loss | **+10.2 BNB (~$6,700)** |
| Bug class | Reentrancy in `releaseSlot` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-unverified_35bc_exp/unverified_35bc_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_35bc_exp" (rewrite)

0.6 BNB `unlockSlot(3)` → `releaseSlot(3)` → `fallback()` re-enters → 18 × 0.6 BNB = 10.8 BNB back.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-unverified_35bc_exp` forks BSC at block **46,886,078**:

- PoC: 19 nested calls, 18 × 0.6 BNB; **+10.2 BNB** (~$6,700) (tx `0xd7a61b07…777d`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations`.
