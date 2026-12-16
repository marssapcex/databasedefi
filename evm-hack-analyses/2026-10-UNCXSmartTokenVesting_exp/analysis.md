# 2026-10 — UNCXSmartTokenVesting: UNCX Smart Token Vesting — Shared-Pool Share Double-Debit

**Incident summary:** UNCX Smart Token Vesting V2 keeps every vesting of a given ERC-20 in one contract balance and tracks ownership with internal shares. release() pays a fraction of that whole balance, then decrements _totalTokenShares without reducing the position’s _depositedShares. cancel() later computes shares to remove from _depositedShares and ignores schedule.released, so the same shares leave the global total a second time. The create path is permissionless. A tranche that already ended is 100% releasable at block.timestamp. The attacker, per token, flash-borrows inventory, opens a small fully vested payout position and one or two soft top-up-able helpers, releases the helpers, donates extra tokens into the pool, tops the helpers up, cancels them, and releases the payout position against the corrupted denominator. Flash principal is repaid inside the same callback. What the exploit contract still holds is the stolen inventory: the five balances in output.txt:6–output.txt:10. testExploit gas is 8,017,284. Suite result: ok, 1 passed (output.txt:4, output.txt:1188). The same bytecode was deployed

**Loss: This transaction keeps, after every flash loan is repaid: 55,601,598.708417972560603048 EDGEN, 9,055,847.637887682268154756 ZC, 40,155.284285661160205717 pepecoin, 65,372.217059159993437512 LO0P, 113,657.766933968 $PAAL .** Bug class: **vuln/logic/state-update · vuln/logic/incorrect-state-transition · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / fork parent 26,191,744, attack block 26,191,745 / 14 Oct 2026. vm.warp(1791992999) matches that block’s timestamp so the attacker’s create-tranches (ending at 1,791,992,998) are already fully vested |
| Chain / block | Ethereum (chainId 1) / fork parent 26,191,744, attack block 26,191,745 / 14 Oct 2026. vm.warp(1791992999) matches that block’s timestamp so the attacker’s create-tranches (ending at 1,791,992,998) are already fully vested |
| Vulnerable contract | VestingManager — 0xA98F06312b7614523d0f5e725e15fd20fB1b99F5 (not a proxy) |
| Victim / pool | Retained |
| Attacker | 0x78C9B11853E4f183a34C63fFd1924d2319a2f5B3 |
| Attacker contract | Live 0xf6D072254Eb8A9B06e0bA21221b498332C1BC35E. PoC contract UNCXVestingExploit at 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f |
| Attack tx | 0x352065378c4a41b77e5b6a1e5b5616cd2886c3e1a2c87ed3db8e5ddddc23823d |
| Loss | This transaction keeps, after every flash loan is repaid: 55,601,598.708417972560603048 EDGEN, 9,055,847.637887682268154756 ZC, 40,155.284285661160205717 pepecoin, 65,372.217059159993437512 LO0P, 113,657.766933968 $PAAL (output.txt:6–output.txt:10). Contemporaneous reports put this first Ethereum drain near $86K–$89K gross and about $85.6K retained. UNCX’s later incident report puts the fo… |
| Bug class | vuln/logic/state-update · vuln/logic/incorrect-state-transition · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-UNCXSmartTokenVesting_exp/UNCXSmartTokenVesting_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-UNCXSmartTokenVesting_exp" (rewrite)

UNCX Smart Token Vesting V2 keeps every vesting of a given ERC-20 in one contract balance and tracks ownership with internal shares. release() pays a fraction of that whole balance, then decrements _totalTokenShares without reducing the position’s _depositedShares. cancel() later computes shares to remove from _depositedShares and ignores schedule.released, so the same shares leave the global total a second time. The create path is permissionless. A tranche that already ended is 100% releasable at block.timestamp. The attacker, per token, flash-borrows inventory, opens a small fully vested payout position and one or two soft top-up-able helpers, releases the helpers, donates extra tokens into the pool, tops the helpers up, cancels them, and releases the payout position against the corrupted denominator. Flash principal is repaid inside the same callback. What the exploit contract still holds is the stolen inventory: the five balances in output.txt:6–output.txt:10. testExploit gas is 8,017,284. Suite result: ok, 1 passed (output.txt:4, output.txt:1188). The same bytecode was deployed

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-UNCXSmartTokenVesting_exp`: loss This transaction keeps, after every flash loan is repaid: 55,601,598.708417972560603048 EDGEN, 9,055,847.637887682268154756 ZC, 40,155.284285661160205717 pepecoin, 65,372.217059159993437512 LO0P, 113,657.766933968 $PAAL (output.txt:6–output.txt:10). Contemporaneous reports put this first Ethereum drain near $86K–$89K gross and about $85.6K retained. UNCX’s later incident report puts the fo…; date Ethereum (chainId 1) / fork parent 26,191,744, attack block 26,191,745 / 14 Oct 2026. vm.warp(1791992999) matches that block’s timestamp so the attacker’s create-tranches (ending at 1,791,992,998) are already fully vested.
- Registry classes: `vuln/logic/state-update · vuln/logic/incorrect-state-transition · vuln/logic/missing-check`.
