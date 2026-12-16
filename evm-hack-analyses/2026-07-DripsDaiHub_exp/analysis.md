# 2026-07 — DripsDaiHub: Drips Network DaiDripsHub give() — uint128 → int128 cast flips fund flow

**Incident summary:** 1. Drips Network’s DAI hub lets any user call give(receiver, amt) to gift DAI stream collectable balance to a receiver. Accounting debits the giver via a signed _transfer(user, -int128(amt)). 2. There is no bound check that amt ≤ type(int128).max (≈ 1.7e38) before the cast. A uint128 above that limit wraps to a negative int128. 3. Negating that wrapped value flips the sign: -int128(amt) becomes positive, so ERC20DripsHub._transfer takes the withdraw branch — pull DAI from DaiReserve and send it to the caller — instead of the intended transferFrom deposit path. 4. The attacker crafts amt = 2^128 − reserveBalance, which makes -int128(amt) = +reserveBalance, draining the entire reserve (24,882.99 DAI) in one give(). Two coupled mistakes: 1. Missing range validation on a value that crosses a signed/unsigned type boundary (uint128 → int128). Safe max is 2^127 − 1; the parameter allows up to 2^128 − 1. 2. Sign-overloaded transfer API: a single int128 both *moves* funds and *selects direction*. Any wrap that flips the sign silently reverses economic intent with no secondary auth (no allowan

**Loss: 24,882.995421947667857715 DAI (full DaiReserve balance at attack block).** Bug class: **vuln/arithmetic/overflow · vuln/input-validation/boundary · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 25529926 (attack in 25529927) / 2026-07-15 |
| Chain / block | Ethereum mainnet / fork 25529926 (attack in 25529927) / 2026-07-15 |
| Vulnerable contract | DaiDripsHub proxy — 0x73043143e0A6418cc45d82D4505B096b802FD365 |
| Victim / pool | 0xF9BBb2dF44cfe46e501cf91c99B2f8FeF9D9d44A |
| Attacker | 0x84dA7a5e2315Eb798f04B75554AeB15047269CCE |
| Attacker contract | 0x00c64B5a926ba1fceC30EfaD88C344c619F54F12 (CREATE, attacker nonce 0, same block) |
| Attack tx | 0xc38a6e2259a85ced94238a0b0a49697992f2a6b8140c28f3fd2343d3d8434130 |
| Loss | 24,882.995421947667857715 DAI (full DaiReserve balance at attack block) |
| Bug class | vuln/arithmetic/overflow · vuln/input-validation/boundary · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-DripsDaiHub_exp/DripsDaiHub_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-DripsDaiHub_exp" (rewrite)

1. Drips Network’s DAI hub lets any user call give(receiver, amt) to gift DAI stream collectable balance to a receiver. Accounting debits the giver via a signed _transfer(user, -int128(amt)). 2. There is no bound check that amt ≤ type(int128).max (≈ 1.7e38) before the cast. A uint128 above that limit wraps to a negative int128. 3. Negating that wrapped value flips the sign: -int128(amt) becomes positive, so ERC20DripsHub._transfer takes the withdraw branch — pull DAI from DaiReserve and send it to the caller — instead of the intended transferFrom deposit path. 4. The attacker crafts amt = 2^128 − reserveBalance, which makes -int128(amt) = +reserveBalance, draining the entire reserve (24,882.99 DAI) in one give(). Two coupled mistakes: 1. Missing range validation on a value that crosses a signed/unsigned type boundary (uint128 → int128). Safe max is 2^127 − 1; the parameter allows up to 2^128 − 1. 2. Sign-overloaded transfer API: a single int128 both *moves* funds and *selects direction*. Any wrap that flips the sign silently reverses economic intent with no secondary auth (no allowan

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-DripsDaiHub_exp`: loss 24,882.995421947667857715 DAI (full DaiReserve balance at attack block); date Ethereum mainnet / fork 25529926 (attack in 25529927) / 2026-07-15.
- Registry classes: `vuln/arithmetic/overflow · vuln/input-validation/boundary · vuln/logic/missing-validation`.
