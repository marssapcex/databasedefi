# 2024-12 — GemPadLock (ETH/BSC/Base): `collectFees(lockId)` snapshots balances, calls `NPM.collect()` and **refunds the balance delta to the lock owner** — with no `nonReentrant`, a fee token whose `transfer` **re-enters `multipleLock`** registers a new lockId inside the fee-collect window, the delta is refunded, and the free lockId later `unlock`s victim inventory: ~$2M multi-chain

**Incident summary:** The GemPad lock family (proxy `0x10B5F02956d242aB770605D59B7D27E51E45774C`, pre-fix impl `0xc25c516eb7d86b5ec38c07182f4a2f73ac81eead`; same family on Ethereum, BSC, Base) is a shared LP/ERC20 time-lock. **The bug: missing `nonReentrant` + balance-delta fee collect + re-enter `multipleLock` via a malicious ERC20.** (1) `collectFees(lockId)` snapshots GemPad balances, calls `INonfungiblePositionManager.collect()` on a UniV3 NFT lock, then refunds the balance deltas to the lock owner; (2) `collect()` eventually `transfer`s pool tokens — if the fee token is **attacker-controlled**, its `transfer` re-enters `multipleLock`; (3) `multipleLock` pulls attacker tokens into GemPad and registers a **new lockId** while still inside the fee-collect balance window; (4) the balance delta after re-entry is refunded to the attacker, and the free lockId later `unlock`s victim inventory (this PoC: FOMO–WETH UniV2 LP). Fixed by adding `nonReentrant` on the public lock/fee paths and upgrading the impl.

Attack (**2024-12-17**, Ethereum/BSC/Base, ~$1.9–2.2M locked LP/ERC20 inventory):
1. sets up a UniV3 lock whose fee token is attacker-controlled;
2. `collectFees` → NPM.collect → UniV3Pool.collect → malicious token `transfer` re-enters `multipleLock`, registering a new lockId inside the open balance-delta window;
3. the refunded delta funds the attacker, and the extra lockId unlocks the victim's locked inventory (FOMO–WETH LP in the PoC);
4. total loss **~$1.9–2.2M (~$2M)** across the three chains.

**Loss: ~$2M multi-chain.** Bug class: **missing `nonReentrant` + balance-delta fee collect + re-enter `multipleLock` via malicious ERC20**.

| Field | Value |
|---|---|
| Date | 2024-12-17 |
| Chain / block | Ethereum, BSC, Base |
| Vulnerable contract | GemPadLock proxy `0x10B5F02956d242aB770605D59B7D27E51E45774C` (impl `0xc25c516e…eead`) |
| Bug class | Reentrancy via malicious fee token |
| Loss | **~$1.9–2.2M locked LP/ERC20** |

## Sources (analysis articles)

1. **Registry write-up** — `2024-12-GemPadLock_exp/GemPadLock_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "GemPadLock_exp" (rewrite)

`collectFees` balance window → malicious token `transfer` re-enters `multipleLock` → double credit → unlock victim LP.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-GemPadLock_exp` reproduces the 2024-12-17 incident:

- PoC: FOMO–WETH UniV2 LP unlocked via free lockId; ~$1.9–2.2M across Ethereum, BSC, Base.
- Registry notes: missing `nonReentrant`, balance-delta fee collect.
