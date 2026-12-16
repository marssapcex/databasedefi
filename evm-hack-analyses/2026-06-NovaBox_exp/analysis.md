# 2026-06 — NovaBox: NovaBox Exploit — Stale Dividend Checkpoint on Join + Constructor extcodesize Bypass

**Incident summary:** 1. NovaBox is a 2018-era "ETH+NOVA dividend box" written in Solidity 0.4.25. Depositing ETH or NOVA levies an 11% fee; the fee is distributed to existing dual-asset depositors via a points-based accumulator (total4EthDivPoints / total6EthDivPoints and the token equivalents, NovaBox.sol:162-176). 2. To receive dividends an address must hold both ETH and NOVA contributions and be in the investor list (addedToList[addr] == true). An address is added to the list by addToList (NovaBox.sol:242-254) — but addToList never initialises the joiner's last*DivPoints checkpoints to the current accumulator totals. 3. The ETH-deposit fallback runs updateAccount(sender) *before* it distributes the new deposit's fee and *before* it adds the sender to the list (NovaBox.sol:288-317). Because the sender is not yet on the list, updateAccount records last*DivPoints[sender] at the *pre-deposit* accumulator value, then the deposit's own 10% fee bumps the accumulator higher, and only then is the sender added — with a stale checkpoint pinned below the new total. 4. On the very next updateAccount (inside withdr

**Loss: 56.73 ETH drained from the NovaBox dividend pot (~56.729621359923131444 ETH net profit asserted by the PoC, output.txt:1540).** Bug class: **vuln/logic/state-update · vuln/access-control/broken-logic**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork @ 25,281,767 / June 2026 |
| Chain / block | Ethereum mainnet / fork @ 25,281,767 / June 2026 |
| Vulnerable contract | NovaBox — 0xbc4191167D4B0251cAB5201a527Daa8a7d3846b0 |
| Victim / pool | NovaBox itself — it both holds the contributed ETH and pays the dividends (self-victim) |
| Attacker | 0x3690c5EFc63eeA1167c4d92a3f2dD8afdb85C294 |
| Attacker contract | 0xB50bE385f6EB02aE379DA3D3A1BB58a0dc260858 |
| Attack tx | 0x0cfa357e9e4db1540246f17cb6bfa0634ff8727d7cf241b63fb22605021c8844 |
| Loss | 56.73 ETH drained from the NovaBox dividend pot (~56.729621359923131444 ETH net profit asserted by the PoC, output.txt:1540) |
| Bug class | vuln/logic/state-update · vuln/access-control/broken-logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-NovaBox_exp/NovaBox_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-NovaBox_exp" (rewrite)

1. NovaBox is a 2018-era "ETH+NOVA dividend box" written in Solidity 0.4.25. Depositing ETH or NOVA levies an 11% fee; the fee is distributed to existing dual-asset depositors via a points-based accumulator (total4EthDivPoints / total6EthDivPoints and the token equivalents, NovaBox.sol:162-176). 2. To receive dividends an address must hold both ETH and NOVA contributions and be in the investor list (addedToList[addr] == true). An address is added to the list by addToList (NovaBox.sol:242-254) — but addToList never initialises the joiner's last*DivPoints checkpoints to the current accumulator totals. 3. The ETH-deposit fallback runs updateAccount(sender) *before* it distributes the new deposit's fee and *before* it adds the sender to the list (NovaBox.sol:288-317). Because the sender is not yet on the list, updateAccount records last*DivPoints[sender] at the *pre-deposit* accumulator value, then the deposit's own 10% fee bumps the accumulator higher, and only then is the sender added — with a stale checkpoint pinned below the new total. 4. On the very next updateAccount (inside withdr

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-NovaBox_exp`: loss 56.73 ETH drained from the NovaBox dividend pot (~56.729621359923131444 ETH net profit asserted by the PoC, output.txt:1540); date Ethereum mainnet / fork @ 25,281,767 / June 2026.
- Registry classes: `vuln/logic/state-update · vuln/access-control/broken-logic`.
