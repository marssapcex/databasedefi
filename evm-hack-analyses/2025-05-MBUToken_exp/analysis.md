# 2025-05 — MBU Token (BSC): `deposit()` prices the deposit via a **spot AMM oracle** and its mint formula carries an **extra `× 1e18`** that the two 18-decimal prices should have cancelled — depositing 0.001 WBNB (~$0.66) mints ~9.73×10³³ MBU: sell a slice → 2,157,126 BUSD

**Incident summary:** The `Staking/Deposit` ERC1967 proxy `0x95e92B09b89cF31Fa9F1Eca4109A85F88EB08531` (BSC, v0.8.20, optimizer 200), impl `0x94e7…`, works with the **MBU** token proxy (`0x0dFb6Ac3A8Ea88d058bE219066931dB2BeE9A581`, impl `0xB1C4605f…29Aa8`) and a **spot-AMM price oracle** proxy (`0x4CbBB1b6ab63b6B01F9309b0Aa53a05962A4A66B`). Flow: `deposit(token, amount)` reads `getBNBPriceInUSDT()` (WBNB/USDT pair `0x16b9a8…`) and `getMBUPriceInUSDT()` (MBU/USDT pair `0xB5252FCef718F8629F81f1DFCfF869594AD478c6`), values the deposit in USDT, and mints `USD value / MBU price` — **but the formula multiplies by 1e18 again**, while both prices are already 1e18-scaled: `mintAmount = depositAmount * getBNBPriceInUSDT() * 1e18 / getMBUPriceInUSDT()` (decimal-mismatch / unit-mismatch, spot-price oracle). Every wei of value mints ≈**1e18×** too much MBU.

Attack (BSC, block **49,470,430**, **May 2025**, tx `0x2a65254b41b42f39331a0bcc9f893518d6b106e80d9a476b8ca3816325f4a150`; attacker EOA `0xb32a53af96f7735d47f4b76c525bd5eb02b42600`, contract `0x631adff068d484ce531fb519cda4042805521641`):
1. deposits **0.001 WBNB (≈$0.66)** (fair mint 0.00973 MBU) → receives **9,731,099,570,720,980,659,843,835,099,042,677 MBU** ≈ 9.73×10³³ (exactly reproduces: `1e15 × 656.9216e18 × 1e18 / 67.5074e18`);
2. sells **30,000,000 MBU** into the MBU/USDT pair;
3. drains **2,157,126 BUSD (~$2.16M)** — essentially the whole USDT reserve; total cost ~1 BNB (~$657).

**Loss: ~$2.16M (2,157,126 BUSD).** Bug class: **decimal-scaling / unit-mismatch error in mint math (mint amount ≈ 1e18× too large)**.

| Field | Value |
|---|---|
| Date | May 2025 (block **49,470,430**) |
| Chain / block | BSC |
| Vulnerable contract | `Staking/Deposit` proxy `0x95e92B09b89cF31Fa9F1Eca4109A85F88EB08531` (v0.8.20) |
| MBU token | `0x0dFb6Ac3A8Ea88d058bE219066931dB2BeE9A581` |
| Price oracle | `0x4CbBB1b6ab63b6B01F9309b0Aa53a05962A4A66B` (spot AMM) |
| Victim pool | MBU/USDT pair `0xB5252FCef718F8629F81f1DFCfF869594AD478c6` |
| Attacker | EOA `0xb32a53af…2600` / contract `0x631adff0…1641` |
| Attack tx | `0x2a65254b41b42f39331a0bcc9f893518d6b106e80d9a476b8ca3816325f4a150` |
| Loss | **≈2,157,126 BUSD (~$2.16M)** |
| Bug class | Extra 1e18× mint scaling |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-MBUToken_exp/MBUToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "MBUToken_exp" (rewrite)

Deposit 0.001 WBNB → formula's extra 1e18 → 9.73e33 MBU → sell 30M MBU → 2,157,126 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-MBUToken_exp` forks BSC at block **49,470,430**:

- PoC: fair mint 0.00973 MBU vs actual 9.73e33; **≈2,157,126 BUSD** (tx `0x2a65254b…a150`).
- Registry notes: classes `vuln/arithmetic/decimal-mismatch · vuln/oracle/spot-price`.
