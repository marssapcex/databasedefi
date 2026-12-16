# 2022-09 — NXUSD / Nereus Protocol: the Cauldron values a Trader Joe USDC/WAVAX LP with a naive reserve-sum oracle, so a $51M Aave flash loan inflates the LP's "fair value" to ~$1,330M and borrows 998,000 NXUSD against ~$500K of collateral

**Incident summary:** On **6 September 2022** (Avalanche C-Chain, block **19,613,451**, timestamp `1662492396`), the **NXUSD** single-collateral market of Nereus Finance — a **`CauldronV2` clone** `0xC0A7a7F141b6A5Bce3EC1B81823c8AFA456B6930` (master `0xE767C6C3Bf42f550A5A258A379713322B6c4c060`) inside **`DegenBox`** `0x0B1F9C2211F77Ec3Fa2719671c5646cf6e59B775` — was drained of **~$371,406** (net profit, paid out in native USDC). The root cause is the market's **price oracle** `0xf955a6694C6F5629f5Ecd514094B3bd450b59000`: a **naive LP-token fair-value oracle** that computes `(reserve0 + reserve1) / totalSupply` from the **instantaneous** Trader Joe USDC/WAVAX reserves of the JLP collateral `0xf4003F4efBE8691B60249E6afbD307aBE7758adb`. A flash loan lets the attacker skew those reserves in one block and make the **collateral look ~2,600× more valuable** than it is.

Attack (Nereus post-mortem + ImmuneBytes):
1. **flash-loan 51,000,000 USDC** from **Aave v3**;
2. swap **280,000 USDC → 14,735 WAVAX** in the Joe wAVAX/USDC pool;
3. add liquidity **260,000 USDC + 13,401 WAVAX** → receive **0.04533097793130507 JLP**;
4. swap the remaining **50,460,000 USDC → 505,213 WAVAX**, **artificially inflating the pool price to ~$98 per WAVAX**;
5. deposit the 0.04533 JLP into the **NXUSD market** and **borrow 998,000 NXUSD** — "the manipulated collateral value was **~$1,330M USD**, whereas its true market value was around **$500K USD**";
6. swap **506,547 WAVAX** back → **50,426,896 USDC**;
7. swap **998,000 NXUSD → 955,678 avCRV** in the NXUSD Factory 3crv pool, **955,678 avCRV → 977,269 USDC.e** in the 3crv pool, **USDC.e → 970,010 USDC**;
8. **repay 51,025,500 USDC** to Aave v3 → **net ≈ $371,406**.

The attacker EOA `0xdebfd7E879d4Bc4D3A75D5046dC9d2b5e0AB6b35` (per the Nereus post-mortem); attack tx `0x0ab12913f9232b27b0664cd2d50e482ad6aa896aeb811b53081712f42d54c026`; the exploit contract was deployed minutes before the single-block trade. Nereus liquidated and **paused the exploited JLP market**, absorbed the ~$500K NXUSD bad debt with its own treasury (NXUSD stayed over-collateralised), and announced TWAP feeds for assets without Chainlink oracles plus a 20% white-hat offer. Bug class: **price-oracle manipulation — instantaneous (single-block, flash-loan-funded) inflation of a Uniswap-V2-style LP token used as lending collateral**.

| Field | Value |
|---|---|
| Date | 6 September 2022 (block **19,613,451**, ts `1662492396`) |
| Chain / block | Avalanche C-Chain |
| Vulnerable contract | `CauldronV2` clone (NXUSD single-collateral market) `0xC0A7a7F141b6A5Bce3EC1B81823c8AFA456B6930` (master `0xE767C6C3Bf42f550A5A258A379713322B6c4c060`) |
| Root-cause contract | Price oracle `0xf955a6694C6F5629f5Ecd514094B3bd450b59000` — naive reserve-sum / totalSupply LP fair-value oracle |
| Victim pool | NXUSD `DegenBox` `0x0B1F9C2211F77Ec3Fa2719671c5646cf6e59B775`; collateral = Trader Joe USDC/WAVAX LP `0xf4003F4efBE8691B60249E6afbD307aBE7758adb` |
| Attacker | EOA `0xdebfd7E879d4Bc4D3A75D5046dC9d2b5e0AB6b35`; PoC harness `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0x0ab12913f9232b27b0664cd2d50e482ad6aa896aeb811b53081712f42d54c026` |
| Loss | **~$371,406** net profit (998,000 NXUSD borrowed against ~$500K of inflated collateral; ~$500K bad debt) |
| Bug class | Price-oracle manipulation — instantaneous LP-token value inflation used as lending collateral |

## Sources (analysis articles)

1. **Nereus Protocol (post-mortem)** — *Post-Mortem — Flash-Loan Exploit in single NXUSD Market* — <https://medium.com/nereus-protocol/post-mortem-flash-loan-exploit-in-single-nxusd-market-343fa32f0c6>
2. **ImmuneBytes** — *AVAX/USDC Joe LP NXUSD Market — Flash Loan Exploit — Sep 6, 2022 — Detailed Analysis* — <https://www.immunebytes.com/blog/avax-usdc-joe-lp-nxusd-market-flash-loan-exploit-sep-6-2022-detailed-analysis/>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Nereus Protocol — "Post-Mortem — Flash-Loan Exploit in single NXUSD Market" (rewrite)

At approximately 10:30PM UTC on September 6th, the Nereus team notified the community of an incident — later reported by CertiK and on-chain analysts as a flash-loan exploit resulting in a **$371k** gain. The exploiter deployed a custom contract that facilitated the trade in a single block.

1. Flash loan of **51,000,000 USDC** from **Aave v3**.
2. Swap **280,000 USDC → 14,735 WAVAX** in the wAVAX/USDC Joe pool.
3. Add liquidity **260,000 USDC + 13,401 WAVAX** to the Joe pool → acquire **0.04533097793130507 JLP**.
4. Swap **50,460,000 USDC → 505,213 WAVAX**, inflating the price to ~$98/WAVAX.
5. Use the NXUSD market's borrow function, depositing 0.04533 JLP, and borrow **998,000 NXUSD** — the manipulated collateral value was **~$1,330M**, true value ~**$500K**.
6. Swap **506,547 WAVAX → 50,426,896 USDC**.
7. Swap **998,000 NXUSD → 955,678 avCRV** in the NXUSD Factory 3crv pool.
8. Swap **955,678 avCRV → 977,269 USDC.e**.
9. Swap **977,269 USDC.e → 970,010 USDC**.
10. Repay the flash loan: **51,025,500 USDC** to Aave v3.

Remediation: TWAP price feeds (especially for assets without Chainlink oracles), review of audit/security practices; 20% white-hat reward offered; NXUSD remains over-collateralised.

---

## 2. ImmuneBytes — "AVAX/USDC Joe LP NXUSD Market — Detailed Analysis" (rewrite)

The incident is isolated to a single collateral market (the AVAX/USDC Joe LP market); the oracle valued the LP position via reserve sums and total supply, so one block of 50M+ USDC of swaps doubled the "fair value" of the JLP. Step-by-step reproduction mirrors the Nereus post-mortem: 51M USDC Aave v3 flash loan → manipulate the wAVAX/USDC Joe pool price to ~$98/AVAX → add 260k/13.4k liquidity → borrow **998,000 NXUSD** against collateral valued at **~$1,330M** (true ~$500K) → unwind the Joe pool → 998,000 NXUSD → 955,678 avCRV → 977,269 USDC.e → **970,010 USDC** → repay the 51,025,500 USDC flash loan, leaving **~$371k** in profit. Bad debt of ~$500K NXUSD was later cleared from the protocol treasury.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-NXUSD_exp` forks Avalanche at block **19,613,451**:

- PoC (Solidity 0.6.12-era Cauldron; PoC harness `ContractTest` `0x7FA9385b…1496`) does the 51M USDC Aave v3 flash loan, skews the Joe USDC/WAVAX reserves, mints the JLP, **borrows 998,000 NXUSD** against the inflated collateral and cashes out through Curve 3crv → USDC: **~$371,406 net** (tx `0x0ab12913…c026`).
- Live: attacker `0xdebfd7E8…6b35`; Nereus paused the market and took the ~$500K bad debt on its balance sheet.
- Registry notes: Cauldron/NXUSD Solidity v0.6.12 (optimizer 200), Curve pools Vyper 0.2.15/0.2.16; bug class "price-oracle manipulation — instantaneous (single-block, flash-loan-funded) inflation of a Uniswap-V2-style LP token used as lending collateral".
