# 2021-09 — ZABU Finance (Avalanche): a 6%-fee SPORE stake shrinks `lpSupply` to near zero and mints 4.5B ZABU

**Incident summary:** ZABU Finance's `ZABUFarm` is a MasterChef-style farm on Avalanche; one of its pools (pid 38) stakes **SPORE** (`0x6e7f5C0b9f4432716bDd0a77a3601291b9D9e985`), a **fee-on-transfer token** that takes 6% on every transfer. The farm recorded the **amount the user passed in** as their stake instead of the **amount it actually received**, and on withdrawal paid back the full recorded amount. Each deposit/withdraw cycle therefore costs the farm more SPORE than it takes in: with a flash loan of SPORE (from the Pangolin SPORE/WAVAX or SPORE/PNG pairs), the attacker repeatedly deposited and withdrew until the farm's SPORE balance — the `lpSupply` divisor in "block rewards ÷ total staked SPORE" — was almost zero. Since the reward per share is `reward × 1e18 / lpSupply`, collapsing the divisor makes a tiny early stake (an attacker contract that had deposited a small amount of SPORE hours before, via attack contract 1) claim an enormous ZABU reward. On **12 September 2021** the attacker collected **4.5 billion ZABU** and dumped it into the ZABU liquidity pools on Pangolin and Trader Joe, crashing the price from ~$0.0047 to near zero. ZABU's team said the attached assets in the SPORE pool (~402.9 WETH — wrapped as "Avalanche ETH"? the reported list is 402.9 ETH, 23,157 WAVAX, 21,501 PNG, 106,848 AVE, 361,267 USDT, 23,958.93 JOE) were worth **~$3.2M**, and that the attacker pulled **~$600k** of real value from ZABU LPs; it was one of the first big exploits on Avalanche. The registry PoC (`2021-09-ZABU_exp`) replays the loop at block 4,177,751 for **+1,089.39 WAVAX** net after dumping 4,526,636,431 ZABU (~$70K at the fork).

| Field | Value |
|---|---|
| Date | 12 September 2021 |
| Chain / block | Avalanche C-Chain; registry PoC forks at **4,177,751** |
| Vulnerable contract | ZABU `MasterChef` farm — `0xf61b4f980A1F34B55BBF3b2Ef28213Efcc6248C4` (pid **38** = SPORE pool) |
| Enabling token | SPORE (Spore.Finance, 6% fee-on-transfer) — `0x6e7f5C0b9f4432716bDd0a77a3601291b9D9e985` (Solidity v0.7.6, optimizer 1, 200 runs) |
| Reward token (stolen) | ZABU — `0xDd453dBD253fA4E5e745047d93667Ce9DA93bbCF` |
| Pools touched | Pangolin SPORE/WAVAX `0x0a63179a8838b5729E79D239940d7e29e40A0116`; Pangolin SPORE/PNG `0xad24a72ffE0466399e6F69b9332022a71408f10b` (flash-swap sources); router Pangolin `0xE54Ca86531e17Ef3616d22Ca28b0D458b6C89106` |
| Attacker | EOA `0xC5bf657eF53e3F61f1a8a07A3c7b3F4271e4D5db` (per SlowMist); attack contracts `0x0e65Fb2c02C72E9a2e32Cc42837df7E46219F400` and `0x5c9AD7b877F06e751Ee006A3F27546757BBE53Dd` |
| Attack txs | staking `0xf76b37ed46c218d4b791e9769b139c3e1f43d1888f37ff0a647c7a8bb58528fb`; attack `0x0d65ce5c7a0c072b14ec5da08488d07778f334a7ddb6b7a30df97f274f3e1eb3`; profitable `0x8b3042e55a63f39bb388240a089cf4d51e59abe7cb0bff303c6dbb19eaeb75ac` |
| Loss | **4,526,636,431 ZABU** drained and dumped (~$3.2M pool TVL per the team; ~$600k realised per the team; ~$70K in the registry's replay); attacker EOA profit **+1,089.39 WAVAX** net |
| Bug class | Accounting integrity — MasterChef reward-per-share derived from a manipulable live LP-token balance plus a fee-on-transfer mismatch |

## Sources (analysis articles)

1. **SlowMist** — *Brief analysis of Zabu Finance being hacked*, 12 September 2021 — <https://slowmist.medium.com/brief-analysis-of-zabu-finance-being-hacked-44243919ea29>
2. **Halborn** — *Explained: The Zabu Finance Hack (September 2021)*, 17 September 2021 — <https://www.halborn.com/blog/post/explained-the-zabu-finance-hack-september-2021>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. SlowMist — "Brief analysis of Zabu Finance being hacked" (rewrite)

According to SlowMist Zone intelligence, on **September 12, 2021**, the Zabu Finance project on Avalanche suffered a flash-loan attack.

1. The attacker first created **two attack contracts**, then swapped WAVAX into SPORE tokens through attack contract 1 in Pangolin, and deposited the SPORE into the **ZABUFarm** contract to prepare for the subsequent acquisition of ZABU token rewards.
2. The attacker borrowed **SPORE** from a Pangolin flash loan via attack contract 2, then used the SPORE to perform **`deposit/withdraw` operations** in ZABUFarm. Since SPORE charges a fee during transfer (in the SPORE contract), the amount of SPORE **actually received** by the ZABUFarm contract is **less** than the amount of staking passed in by the attacker. However, ZABUFarm recorded the **staking number the user received** rather than the number of tokens the contract received — yet allowed the user to withdraw the **entire recorded staking** when taking out. As a result, the SPORE actually received by ZABUFarm on staking is less than the SPORE transferred out to the attacker on withdrawal.
3. The attacker exploited this accounting defect from the incompatibility between ZABUFarm and the SPORE token, and continuously consumed the SPORE funds in ZABUFarm to a **very low value** through the `deposit/withdraw` operations. The staking reward of ZABUFarm is calculated by dividing the accumulated block rewards by the total amount of SPORE staked in the contract; therefore, when that total is reduced to a very low value, a very large reward is calculated.
4. The attacker obtained a large amount of ZABU token rewards through the previously prepared attack contract 1 in ZABUFarm, then sold the ZABU.

The attack was caused by the incompatibility between Zabu Finance's staking model and SPORE tokens. There have been many attacks caused by such issues. SlowMist recommends that a staking model connected to deflationary tokens should record the **actual token balance change in the contract before and after the transfer**, rather than relying on the number of tokens passed in by the user.

*References:* attack contract 1 `0x0e65Fb2c02C72E9a2e32Cc42837df7E46219F400`; attack contract 2 `0x5c9AD7b877F06e751Ee006A3F27546757BBE53Dd`; staking tx `0xf76b37ed46c218d4b791e9769b139c3e1f43d1888f37ff0a647c7a8bb58528fb`; attack tx `0x0d65ce5c7a0c072b14ec5da08488d07778f334a7ddb6b7a30df97f274f3e1eb3`; profitable tx `0x8b3042e55a63f39bb388240a089cf4d51e59abe7cb0bff303c6dbb19eaeb75ac`.

---

## 2. Halborn — "Explained: The Zabu Finance Hack (September 2021)" (rewrite)

Halborn's explainer covers the ZABU Finance incident of 12 September 2021 as the **first major exploit on Avalanche** — a flash-loan attack on the ZABU farm's SPORE pool. The attacker exploited the **fee-on-transfer ("transfer tax") behaviour of SPORE**: SPORE deducts a percentage on every transfer, but the farm credited the nominal deposit amount rather than the tokens actually received. Staking and withdrawing in a loop therefore **drained the farm's SPORE balance**, collapsing the denominator used for reward-per-share calculation; the attacker's previously opened position then claimed an outsized ZABU reward. Roughly **4.5 billion ZABU** was withdrawn and dumped on Pangolin and Trader Joe — the price slid from around **$0.0047** to near zero. Halborn stresses the reusable lesson: any MasterChef-style accounting that reads a **live, user-manipulable LP balance** breaks when the staked token is deflationary or rebasing; the fix is to measure balance deltas across transfers, and to be aware that forked farm codebases repeat known vulnerability classes. ZABU's team said the attached assets in the SPORE pool (reported as 402.9 ETH, 23,157 WAVAX, 21,501 PNG, 106,848 AVE, 361,267 USDT, 23,958.93 JOE) were worth around **$3.2 million** at the time, that the attacker pulled about **$600k** from the ZABU LPs, and that it would snapshot balances before the exploit and burn the remaining 93.12 million ZABU.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-09-ZABU_exp` replays the deposit/withdraw collapse on an Avalanche fork at block **4,177,751**:

- Flash-swap funds come from the Pangolin SPORE/WAVAX pair `0x0a63179a8838b5729E79D239940d7e29e40A0116` and SPORE/PNG pair `0xad24a72ffE0466399e6F69b9332022a71408f10b`; the harness creates a helper contract via `create2`, deposits SPORE into `MasterChef` `0xf61b4f980A1F34B55BBF3b2Ef28213Efcc6248C4` (pid 38) and loops deposit/withdraw to shrink the farm's SPORE balance; it then claims rewards and sells **4,526,636,431 ZABU** through the Pangolin router `0xE54Ca86531e17Ef3616d22Ca28b0D458b6C89106`.
- Net result logged: **+1,089.39 WAVAX** (~$70K at the fork) from the dumped ZABU; the live incident saw ~4.5B ZABU dumped with a reported ~$3.2M pool TVL impact.
- Registry notes: SPORE is Solidity **v0.7.6** (optimizer 1, 200 runs), Pangolin pairs/PNG v0.5.16; attacker EOA `0xC5bf657eF53e3F61f1a8a07A3c7b3F4271e4D5db`; the ZABU token is `0xDd453dBD253fA4E5e745047d93667Ce9DA93bbCF`.
