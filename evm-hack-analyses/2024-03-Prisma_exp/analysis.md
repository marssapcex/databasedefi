# 2024-03 — Prisma Finance `MigrateTroveZap`: its ERC-3156 `onFlashLoan` callback runs `closeTrove(account)` then `openTrove(account, …)` with `account` read **straight from the attacker-supplied `data`**, and only checks `msg.sender == debtToken` — call `DebtToken.flashLoan(MigrateTroveZap, mkUSD, amount, abi.encode(victim))` directly: close the victim's trove (collateral sent to the Zap), reopen it with less collateral, pocket the delta: ~1.282 wstETH per trove, ~$11M total

**Incident summary:** **`MigrateTroveZap`** (`0xcC7218100da61441905e0c327749972e3CBee9EE`, Solidity v0.8.19, optimizer 1/200) is a thin wrapper meant to let a Prisma borrower migrate their *own* trove between two `TroveManager`s for the same collateral (wstETH `TroveManager` `0x1CC79f3F47BfC060b6F761FcD1afC6D399a968B6`). It implements the ERC-3156 **`onFlashLoan`** callback, and the actual migrate logic — `closeTrove(account)` then `openTrove(account, ...)` — runs **inside that callback**, reading the target `account` straight out of the attacker-supplied `data` blob (MigrateTroveZap.sol:62-83). The intended entry point `migrateTrove()` hard-codes the caller as the account (lines 86-118), but the Zap is **publicly registered as a delegated caller** of `BorrowerOperations` (inherits `DelegatedOps`), and **`onFlashLoan` has no check that the account authorised the flash-loan initiator** — its only guard is `msg.sender == debtToken`. Anyone can call `DebtToken.flashLoan(MigrateTroveZap, mkUSD, amount, abi.encode(victimAccount, ...))` directly.

Attack (Ethereum mainnet, block **19,532,296**, **Mar 28, 2024**, tx `0x00c503b595946bccaea3d58025b5f9b3726177bbdc9674e634244135282116c7`; attacker EOA `0x7e39e3B3ff7aDeF2613d5cC49558eAb74b9a4202`, contract `0xd996073019C74B2fb94ead236e32032405bc027c`; victim trove e.g. `0x56A201b872B50bBdEe0021ed4D1bb36359D291ED`):
1. calls the Zap's `onFlashLoan` by initiating `flashLoan` with `data = abi.encode(victimAccount, …)`;
2. the Zap runs `closeTrove(victimAccount)` — the victim's collateral is sent **to the Zap**;
3. `openTrove(victimAccount, coll=smaller, debt=larger)` — the Zap puts back **less** wstETH than it received while minting new debt to **itself**;
4. the collateral delta sticks to the Zap; the attacker recovers it by repeating the same primitive on a trove they opened (the Balancer wstETH flash loan in the PoC pulls the accumulated wstETH out and settles mkUSD fees): **~1.282 wstETH** per victim trove (~$5.3K); **~$11M** total on-chain.

**Loss: ~$11M total; PoC ≈ 1.282 wstETH.** Bug class: **missing access control on an ERC-3156 flash-loan callback (delegated-ops abuse)**.

| Field | Value |
|---|---|
| Date | Mar 28, 2024 (block **19,532,296**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `MigrateTroveZap` `0xcC7218100da61441905e0c327749972e3CBee9EE` (v0.8.19) |
| Victim / pool | Prisma wstETH `TroveManager` `0x1CC79f3F47BfC060b6F761FcD1afC6D399a968B6` |
| Attacker | EOA `0x7e39e3B3…4202` / contract `0xd9960730…027c` |
| Attack tx | `0x00c503b595946bccaea3d58025b5f9b3726177bbdc9674e634244135282116c7` |
| Loss | **~1.282 wstETH / trove; ~$11M total** |
| Bug class | Permissionless `onFlashLoan` on MigrateTroveZap |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Prisma_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Prisma_exp" (rewrite)

Direct `flashLoan(..., data=victim)` → Zap closes victim trove → reopens with less collateral → keeps delta.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-Prisma_exp` forks Ethereum at block **19,532,296**:

- PoC: 1 victim trove, 1,281,897,208,306,130,557,587 wstETH taken, final attacker balance 1,281,797,208,306,130,557,587 (tx `0x00c503b5…16c7`).
- Registry notes: classes `vuln/access-control/missing-auth`.
