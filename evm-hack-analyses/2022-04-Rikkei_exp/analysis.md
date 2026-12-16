# 2022-04 — Rikkei Finance: `SimplePriceOracle.setOracleData()` has no access control, so anyone can point a lending market's price feed at their own contract and borrow the pool dry

**Incident summary:** **Rikkei Finance** is a DeFi lending platform on **BSC** modelled on Compound (Cointroller + rToken markets). Its price oracle contract — **`SimplePriceOracle`** at `0xD55f01B4B51B7F48912cD8Ca3CDD8070A1a9DBa5` (Solidity v0.5.16, optimizer 200 runs) — exposes **`setOracleData(asset, source)` as `external` with no access control**. On **15 April 2022** (Beijing time) an attacker called **`setOracleData()`** to set the oracle for a collateral asset to **their own malicious oracle contract** (decompiled as returning a huge constant price), then:
1. sent **0.0001 BNB** to the **rBNB** contract (`0x157822aC5fa0Efe98daa4b0A55450f4a182C10cA`) to mint **4,995,533,044,307,110,024 rBNB** (~0.004995 rBNB);
2. with that tiny collateral now **priced arbitrarily high** by the malicious oracle, **borrowed** against it from the **rUSDC**, **rBTC**, **rDAI**, **rUSDT** and **rBUSD** markets: **346,199.78 USDC** (Knownsec: 297,082.798 BSC-USD), **3.033 BTCB**, **52,275.873 DAI**, **299,822.459 BUSD** and more;
3. **swapped** the borrowed tokens to BNB on PancakeSwap;
4. called **`setOracleData()` again to restore the oracle** to the original, covering tracks.

Total profit: **~2,571–2,671 BNB** (~**$1.085–1.1M** per CertiK/Knownsec; the registry's isolated rUSDC leg is **346,199.78 rUSDC ≈ $270K** on a fork at block **16,956,474**). Attacker address `0x803e0930357ba577dc414b552402f71656c093ab`, attack contract `0xe6df12a9f33605f2271d2a2ddc92e509e54e6b5f`, attack tx `0x93a9b022df260f1953420cd3e18789e7d1e095459e36fe2eb534918ed1687492`. The stolen BNB (~2,671 BNB) went to **Tornado Cash** via two malicious intermediary contracts that were then self-destructed. Rikkei Finance confirmed the exploit the same day, announced reimbursement steps for affected users, and later (7 July 2022) announced a partnership with DAI to use its open-source oracles. The root cause — a **missing access-control check** on a price-oracle setter — is one of the most elementary but fatal classes of BSC-era bugs.

| Field | Value |
|---|---|
| Date | 15 April 2022 (fork block **16,956,474**) |
| Chain / block | BSC (chainId 56) |
| Vulnerable contract | Rikkei `SimplePriceOracle` — `0xD55f01B4B51B7F48912cD8Ca3CDD8070A1a9DBa5` — `setOracleData(asset, source)` lacking access control |
| Victim pool / vault | rUSDC market `0x916e87d16B2F3E097B9A6375DC7393cf3B5C11f5` (collateral rBNB `0x157822aC5fa0Efe98daa4b0A55450f4a182C10cA`); Cointroller logic `0x00aa3A4cF3F7528b2465e39AF420Bb3fb1474b7B` behind Unitroller `0x4f3e801Bd57dC3D641E72f2774280b21d31F64e4` |
| Attacker | `0x803e0930357ba577dc414b552402f71656c093ab`; attack contract `0xe6df12a9f33605f2271d2a2ddc92e509e54e6b5f` |
| Attack tx | `0x93a9b022df260f1953420cd3e18789e7d1e095459e36fe2eb534918ed1687492` |
| Loss | ~**$1.1M** (CertiK; Knownsec 2,600 BNB ≈ $1.085M; SlowMist ~2,571 BNB; PoC: **346,199.78 rUSDC**) |
| Bug class | Missing access control on the price-oracle setter — `SimplePriceOracle.setOracleData(asset, source)` lets anyone redirect a market's price feed to an attacker-controlled address, inflating collateral value and enabling an unlimited borrow |

## Sources (analysis articles)

1. **CertiK** — *Revisiting Rikkei Finance Exploit*, 25 July 2022 — <https://www.certik.com/blog/revisiting-rikkei-finance-exploit>
2. **Knownsec Blockchain Lab** — *Rikkei Finance Hacked, Lost Millions of Dollars!*, 19 April 2022 — <https://www.reddit.com/user/KS_Blockchain/comments/u72gks/knownsec_blockchain_lab_rikkei_finance_hacked/>
3. **SlowMist** — *SlowMist: Forensic Analysis of Rikkei Finance Hack*, 11 May 2023 — <https://slowmist.medium.com/slowmist-forensic-analysis-of-rikkei-finance-hack-ba0a77d582bc>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. CertiK — "Revisiting Rikkei Finance Exploit" (rewrite)

This article looks back at the exploit that occurred on **Rikkei Finance** on **15 April 2022**. The hacker was able to **change the oracle to a malicious smart contract** due to a **lack of control measures on access to `setOracleData`**, causing a loss of **$1.1m**.

1. The attacker sent **0.0001 BNB** to the rBNB contract to mint **4,995,533,044,307,111 rBNB**.
2. The attacker **set the oracle to a malicious one** via a public function `setOracleData()`.
3. As the oracle had been replaced, the price of rTokens from the oracle is **manipulated**.
4. The attacker **borrowed 346,199 USDC** at an advantageous price.
5. The attacker swapped the USDC gained from step 4 to BNB and sent the BNB to the attack contract.
6. The attacker repeated steps 4 and 5 to drain BTCB, DAI, USDT and BUSD.
7. The attacker used `setOracleData()` to **change the oracle back to the original one**.

The attacker created two malicious contracts to retrieve the stolen funds from the attack, then deposited them into EOA `0x803e…` before terminating the contracts; the funds were then deposited into **Tornado Cash**, totalling **2,671 BNB**. Rikkei Finance used `SimplePriceOracle` in Cointroller to calculate prices, but **`setOracleData()` was not restricted and could be manipulated by any user**. The team tweeted a public announcement the same day confirming the exploit, announced it would take steps to reimburse all those affected, and moved to further secure its price oracle (including a 7 July 2022 announcement of partnering with DAI to use its open-source oracles).

---

## 2. Knownsec Blockchain Lab — "Rikkei Finance Hacked, Lost Millions of Dollars!" (rewrite)

On **April 15, 2022 (Beijing time)**, Knownsec Blockchain Lab monitored a hack of the DeFi protocol **Rikkei Finance**, and **2,600 BNB (approximately $1.085 million)** of the stolen funds was transferred to **Tornado Cash**.

1. The attacker calls the `setOracleData()` function (visibility `external`) to set the oracle to their own **malicious oracle**.
2. Since the malicious oracle replaces the original, the rToken price output can be **arbitrarily manipulated** by the attack. The attacker sends **0.0001 BNB** to the rBNB contract to obtain **4,995,533,044,307,110.024 rBNB**.
3. The attacker repeats borrow-and-swap to lend out **3.033 BTCB, 52,275.873 DAI, 297,082.798 BSC-USD and 299,822.459 BUSD**, then exchanges them for the corresponding WBNB.
4. Finally the attacker calls `setOracleData()` again to **restore the state** of the oracle. (Another attack variant first converts the BNB to BUSD and then transfers it to rBNB to obtain rBUSD.)

The problem lies in **`SimplePriceOracle.sol`** in Cointroller: its `setOracleData` is visible as `external` and can be called externally. Since the contract **does not restrict the visibility/caller of `setOracleData`**, an attacker can arbitrarily modify the oracle address and take the tokens. Knownsec stresses restricting function visibility and access control when writing contracts.

---

## 3. SlowMist — "Forensic Analysis of Rikkei Finance Hack" (rewrite)

The fundamental reason for Rikkei Finance's attack was the **lack of permission control in the `setOracleData` function call**, which allowed malicious manipulation of the oracle price. As shown in the decompiled code, the oracle returns a price that is written as a large constant.

The attacker then borrowed against **rUSDC, rBTC, rDAI, rUSDT, and rBUSD** contracts. Due to the previous deployment of the malicious oracle, **rBNB was considered to have a high value** and could borrow all the coins in the pool; the attacker then swapped them for BNB on PancakeSwap, resulting in a total profit of approximately **2,571 BNB**. The attack was caused by the lack of authorization in the `setOracleData` function in the **SimplePriceOracle** contract of the Rikkei Finance project — the function can be called arbitrarily. The attacker added a malicious oracle contract to SimplePriceOracle through `setOracleData`; during lending and borrowing, the attacker's small amount of collateral was considered to have high value because the price of the collateral was obtained from the malicious oracle contract.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-Rikkei_exp` reproduces the oracle hijack at **BSC block 16,956,474**:

- The PoC calls `SimplePriceOracle` `0xD55f01B4B51B7F48912cD8Ca3CDD8070A1a9DBa5`'s unrestricted `setOracleData(asset, source)` with a malicious Chainlink-style feed contract (implementing `decimals()`/`latestRoundData()`), mints a dust amount of **rBNB** as collateral, and borrows **346,199.78 rUSDC** from the rUSDC market `0x916e87d16B2F3E097B9A6375DC7393cf3B5C11f5` — the PoC's isolated leg (~$270K).
- Live: total ≈**$1.1M** across rUSDC/rBTC/rDAI/rUSDT/rBUSD (3.033 BTCB, 52,275.873 DAI, ~297,083 BSC-USD, 299,822.459 BUSD, 346,199.78 USDC per CertiK/Knownsec/SlowMist); attacker `0x803e0930357ba577dc414b552402f71656c093ab`, contract `0xe6df12a9f33605f2271d2a2ddc92e509e54e6b5f`, tx `0x93a9b022df260f1953420cd3e18789e7d1e095459e36fe2eb534918ed1687492`; ~2,571–2,671 BNB to Tornado Cash.
- Registry notes: `SimplePriceOracle`, `Cointroller`, `RBep20Delegate` all Solidity v0.5.16 (`+commit.9c3226ce`), optimizer 200 runs, Unitroller proxy.
