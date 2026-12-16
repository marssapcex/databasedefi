# 2024-05 — Trade on Orion (BSC): `redeemAtomic`'s ledger move has **no bound and no solvency check of its own** — its only guard `checkPosition(sender)` returns `true` whenever the user has *no liabilities* (`liabilities[user].length == 0`), and `requestReleaseStake()` un-stakes ORN with **no liability check at all** — self-signed `redeemAtomic` loop drives the signed `int192` ledger negative while every guard passes: ~$645K

**Incident summary:** Orion's Exchange (`ExchangeWithAtomic` proxy `0xe9d1D2a27458378Dd6C6F0b2c390807AEd2217Ca`, Solidity 0.8.15; logic in verified `Exchange` / `OrionVault` / `LibAtomic` at `0x9560364B11512b52B5550444b8f9f552b4D8959B`) keeps an internal ledger of user balances as **signed integers** (`mapping(address => mapping(address => int192)) assetBalances`) — a negative balance is an allowed margin liability covered by collateral, with solvency enforced through `checkPosition()`. **`redeemAtomic()`** is a cross-chain HTLC-style settlement primitive that moves `amount` from a signature-authorized `sender` to a `receiver`; the internal **`LibAtomic.doRedeemAtomic`** (contracts_libs_LibAtomic.sol:82-98) **debits `sender` and credits `receiver` with no bound on the amount and no solvency check of its own** — the only guard is `checkPosition(order.sender)` back in the wrapper (ExchangeWithAtomic.sol:42-47). Two facts turn that guard into a no-op: (1) **`checkPosition` returns `true` whenever the user has *no liabilities*** (`if (liabilities[user].length == 0) return true;`, Exchange.sol:394-397); (2) **`requestReleaseStake()` un-stakes ORN back to the user's balance *without any liability check*** — contradicting its own doc-comment (OrionVault.sol:36-49).

Attack (BSC, block **39,104,878**, **May 28, 2024**, tx `0x660837a1640dd9cc0561ab7ff6c85325edebfa17d8b11a3bb94457ba6dcae18c`; attacker EOA `0x51177db1ff3b450007958447946a2eee388288d2`, contract `0xf8bfac82bdd7ac82d3aeec98b9e1e73579509db6`; 4,000,000 BUSDT Pancake V3 flash from `0x36696169C63e42cd08ce11f5deeBbCeBae652050`):
1. chains a self-signed **`redeemAtomic` loop** that drives the ledger negative while never carrying a *tracked* liability at the moment `checkPosition` runs;
2. `requestReleaseStake` un-stakes ORN despite the negative ledger;
3. withdraws real tokens against the manufactured positive balances: **498,921.92 ORN + 79.90 BNB + 62,444.73 XRP + 17,844.69 BUSDT ≈ $645K** (~568,152 ORN nominal).

**Loss: ~$645K.** Bug class: **missing solvency/position check on a balance-moving primitive (un-collateralized "minting" of internal balances)**.

| Field | Value |
|---|---|
| Date | May 28, 2024 (block **39,104,878**) |
| Chain / block | BSC |
| Vulnerable contract | `ExchangeWithAtomic` `0xe9d1D2a27458378Dd6C6F0b2c390807AEd2217Ca` (0.8.15) |
| Vulnerable logic | `LibAtomic.doRedeemAtomic` `0x9560364B11512b52B5550444b8f9f552b4D8959B`; `OrionVault.requestReleaseStake` |
| Attacker | EOA `0x51177db1…88d2` / contract `0xf8bfac82…9db6` |
| Attack tx | `0x660837a1640dd9cc0561ab7ff6c85325edebfa17d8b11a3bb94457ba6dcae18c` |
| Loss | **~$645K (498,921.92 ORN + 79.90 BNB + 62,444.73 XRP + 17,844.69 BUSDT)** |
| Bug class | Missing position check in `redeemAtomic` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Tradeonorion_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Tradeonorion_exp" (rewrite)

Self-signed `redeemAtomic` loop + liability-free `requestReleaseStake` → withdraw vault tokens.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-Tradeonorion_exp` forks BSC at block **39,104,878**:

- PoC: 4M BUSDT flash; net **498,921.92 ORN + 79.90 BNB + 62,444.73 XRP + 17,844.69 BUSDT** (tx `0x660837a1…e18c`).
- Registry notes: classes `vuln/logic/missing-check · vuln/logic/incorrect-state-transition`.
