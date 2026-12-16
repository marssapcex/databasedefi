# 2025-06 — TokenVault / Gangster Finance "OG Vault" (BSC): `donate()` into the drip pool and `depositTo()` **mint fresh shares in the same tx before `distribute()` releases the donation** — flash 4 WBNB, donate 2, deposit 1.114, harvest 8.108: +4.9836 WBNB

**Incident summary:** `TokenVault` (Gangster Finance "OG Vault", `0x5b68EfE78D9951a8C347A5Dc807998c40934CD14`, BSC, `v0.5.17`, optimizer disabled, runs 200, no proxy) is a dividend staking vault: users lock a BEP20 and receive internal shares in `balanceOf_[user]` / `currentTotalStaked`; earnings come from (1) instant dividends — every deposit/resolve/transfer pays a 10% `divsFee`, `allocateFees` splits it 1/5 instant into `profitPerShare_`; (2) a daily drip — `distribute()` runs on every state-changing call and, if more than `payoutFrequency` (2 seconds) elapsed, releases `dripPoolBalance * dripRate` per-second into `profitPerShare_`. Anyone may call **`donate(amount)`** (transferFrom into the vault, added to `dripPoolBalance`). **The bug: `_depositTokens()` updates `balanceOf_`, `currentTotalStaked` and the `payoutsTo_` baseline before the `distribute()` call in the same transaction releases the just-donated pool** — fresh shares are minted ahead of the donation's distribution into `profitPerShare_`, so the donor/shares capture value they didn't fund (incorrect order of operations / flash-loan / state update).

Attack (BSC, fork block **51,783,614**, **2025-06-17**, tx `0x3de562f2fdaeb379ccbe8d244a56189db2a0f91410cd0f464274e51e4518e555`; attacker EOA `0xc49F2938327aa2cDc3F2f89Ed17b54B3671F05DE`, contract `0x96cFc7fd01fCF3A3b6eE4891b4D2B7e0A951AD70`; Pancake WBNB/USDT 4 WBNB flash swap):
1. flash-swaps **4 WBNB** from the PancakeSwap WBNB/USDT pair;
2. `donate(2 WBNB)`, `deposit ~1.114 WBNB` → mints ~1.0027 shares;
3. `distribute()` (triggered with the deposit) releases the donation against the fresh shares;
4. harvests **8.108 WBNB** of dividends; repays the flash;
5. attacker WBNB 1.4702 → 6.4538 — **+4.9836 WBNB (~$3,226.51)**.

**Loss: ~$3,226.51 (4.9836 WBNB).** Bug class: **same-tx donate+deposit inflates fresh shares against the drip pool**.

| Field | Value |
|---|---|
| Date | 2025-06-17 (fork block **51,783,614**) |
| Chain / block | BSC |
| Vulnerable contract | TokenVault (OG Vault) `0x5b68EfE78D9951a8C347A5Dc807998c40934CD14` (v0.5.17) |
| Attacker | EOA `0xc49F2938…05DE` / contract `0x96cFc7fd…AD70` |
| Attack tx | `0x3de562f2fdaeb379ccbe8d244a56189db2a0f91410cd0f464274e51e4518e555` |
| Loss | **+4.9836 WBNB (~$3,226.51)** |
| Bug class | Donate+deposit ordering |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-TokenVault_exp/TokenVault_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "TokenVault_exp" (rewrite)

Flash 4 WBNB → donate 2 → deposit 1.114 (1.0027 shares) → distribute releases donation → harvest 8.108 → repay → +4.9836 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-TokenVault_exp` forks BSC at block **51,783,614**:

- PoC: WBNB 1.4702 → 6.4538; **+4.9836 WBNB (~$3,226.51)** (tx `0x3de562f2…e555`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/defi/flash-loan-attack · vuln/logic/state-update`.
