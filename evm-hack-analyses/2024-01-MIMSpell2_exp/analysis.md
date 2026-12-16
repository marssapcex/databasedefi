# 2024-01 — Abracadabra MIM Spell V2: `repayForAll()` subtracts from `totalBorrow.elastic` **without touching `totalBorrow.base`** — collapse the rebase to `elastic = 0, base = 97`, then 90× `borrow(1 wei)/repay(1 part)` with round-up `toBase` makes `part` double each iteration (→ 6.0e28); `borrowPart * elastic / base` ≈ 0 for any debt, so the whole cauldron borrows out: 349,003 MIM + 1,807.68 WETH (~$6.5M)

**Incident summary:** Abracadabra's **`CauldronV4`** (`0x7259e152103756e1616A77Ae982353c3751A6a90`, Solidity v0.8.16, opt 200) tracks all borrower debt in a BentoBox-style `Rebase` — `totalBorrow { uint128 elastic; uint128 base; }` (`CauldronV4.sol:89`), where `elastic` is total MIM owed and `base` the sum of user "parts"; a borrower's debt is `borrowPart × elastic / base`. Two flaws chain: (1) **`repayForAll()` is permissionless and subtracts a caller-supplied amount directly from `totalBorrow.elastic` while leaving `base` unchanged** (lines 695-714); (2) **`toBase(roundUp = true)` inflates `base` exponentially when `elastic ≪ base`** (BoringRebase.sol:21-23 grants ≥1 extra base part per borrow while `elastic` barely moves).

Attack (Ethereum, fork at **19,118,659**, **Jan 30, 2024**, tx `0x26a83db7e28838dd9fee6fb7314ae58dcc6aee9a20bf224c386ff5e80f7e4cf2`; attacker EOA `0x87f585809ce79ae39a5fa0c7c96d0d159eb678c9`, contract `0xE1091D17473b049CcCD65c54f71677Da85b77A45`; DegenBox MIM vault `0xd96f48665a1410C0cd669A88898ecA36B9Fc2cce`; MIM `0x99D8a9C45b2ecA8864373A26D1459e3Dff1e17F3`):
1. flash-loans MIM and "repays everyone": `elastic` collapses **248,851 → 8,851 MIM**, then individually repays remaining borrowers down to `elastic = 0, base = 97` (dust from rounding-down repays);
2. runs a `borrow(1 wei)` → `repay(1 part)` loop **90 times** (PoC lines 230-235): the new `part` roughly doubles each iteration (1 → 98 → 195 → 389 → 777 → … → **6.0e28**);
3. `totalBorrow.base` is now astronomically larger than `elastic`, so the solvency check `borrowPart × elastic × rate / base` (line 210) evaluates to **≈ 0 for any debt**;
4. borrows the cauldron's entire MIM balance and walks with **349,003.46 MIM + 1,807.68 WETH (~$6.5M)**.

**Loss: ~$6.5M.** Bug class: **broken rebase invariant — interest-bearing-debt `Rebase` de-synchronized by `repayForAll`, then `toBase(roundUp=true)` exponentially inflates `totalBorrow.base` so debt is ~0**.

| Field | Value |
|---|---|
| Date | Jan 30, 2024 (fork at **19,118,659**) |
| Chain / block | Ethereum |
| Vulnerable contract | `CauldronV4` `0x7259e152103756e1616A77Ae982353c3751A6a90` (v0.8.16, opt 200) |
| Victim accounting | `DegenBox` `0xd96f48665a1410C0cd669A88898ecA36B9Fc2cce` |
| Asset drained | MIM `0x99D8a9C45b2ecA8864373A26D1459e3Dff1e17F3` |
| Attacker | EOA `0x87f58580…78c9` / contract `0xE1091D17…7A45` |
| Attack tx | `0x26a83db7e28838dd9fee6fb7314ae58dcc6aee9a20bf224c386ff5e80f7e4cf2` |
| Loss | **349,003.46 MIM + 1,807.68 WETH (~$6.5M)** |
| Bug class | `repayForAll` rebase desync + round-up |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MIMSpell2_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MIMSpell2_exp" (rewrite)

`repayForAll` → elastic 0/base 97 → 90× borrow/repay doubles base → debt ≈ 0 → **349,003 MIM + 1,807.68 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-MIMSpell2_exp` forks Ethereum at block **19,118,659**:

- PoC: elastic 248,851 → 8,851 → 0; parts 1 → 6.0e28; final 349,003.46 MIM + 1,807.68 WETH (tx `0x26a83db7…4cf2`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/logic/incorrect-state-transition`.
