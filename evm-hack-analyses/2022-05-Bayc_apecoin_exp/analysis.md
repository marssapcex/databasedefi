# 2022-05 — BAYC / ApeCoin airdrop: ERC-3156 flash-loan of vaulted BAYC from NFTX claims 60,564 APE for NFTs the attacker only held transiently

**Incident summary:** On the day of the **ApeCoin (APE) airdrop** (the airdrop snapshot day — **Block 14,403,948**, i.e. 17 March 2022 in the registry's era; the registry entry is listed under May 2022, but the on-chain evidence — the airdrop contract's live claim window and the 14.40M block height — places the exploit on **17 March 2022**), an attacker gamed the **`AirdropGrapesToken`** claim contract (`0x025C6da5BD0e6A5dd1350fda9e3B6a614B205a1F`) with a **flash loan of BAYC NFTs from the NFTX vault**. The airdrop's **`getClaimableTokenAmountAndGammaToClaim()`** computed entitlement from the caller's **instantaneous BAYC balance** (`balanceOf(msg.sender)` on the ERC-721) — it "doesn't consider how long the caller owns those NFTs" (CertiK) — and had **no re-entrancy / per-token claim guard**. The attacker:
1. **bought Bored Ape #1060** on OpenSea for **106 ETH** and used it as the flash-loan fee;
2. called **`NFTXVault.flashLoan()`** on the **NFTX BAYC vault** (`0xEA47B64e1BFCCb773A0420247C0aa0a3C1D2E5C5`, BeaconProxy → `NFTXVaultUpgradeable` `0x73D2ff81…`) to borrow **5.2 vTokens (BAYC)** — an ERC-3156 flash loan;
3. **burned the 5.2 vTokens to redeem 5 BAYCs** (7594, 8214, 9915, 8167, 4755);
4. **claimed APE for all 5 borrowed apes plus the purchased #1060** = **60,564 APE** (`60,564,000,000,000,000,000,000` wei) — while being eligible for only **10,094 APE** from the one Ape actually owned;
5. sent all 6 apes back into the vault to **mint 5.4 vTokens**, repaid the **5.2 vToken** flash loan, and **sold the surplus 0.2 vToken for ~14 ETH** on SushiSwap.

After the flash-loan fee, gas and the loss on the purchased Ape, estimated profit was **~293–350 ETH (~$820K–$1M depending on APE price — CryptoPotato says ~$820K / 293 ETH; Amber Group computes ~$350K at $10 APE and $2,760 ETH; Galaxy Research estimates ~$285K)**. The attacker paid **106 ETH** for #1060 and walked away with **14.15 ETH + 60,564 APE**. The registry's PoC (`2022-05-Bayc_apecoin_exp`, fork block **14,403,948**) reproduces the sequence and measures the claim at **60,564 APE**; the attacker EOA in the registry trace is `0x6703741e913a30D6604481472b6d81F3da45e6E8` (the #1060 holder), the flash-loan/receiver contract is `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`, live tx `0xeb8c3bebed11e2e4fcd30cbfc2fb3c55c4ca166003c7f7d319e78eaab9747098`. Compilers: `AirdropGrapesToken` v0.8.10 (opt 200), `NFTXVaultUpgradeable` v0.8.4 (opt 1000), `BoredApeYachtClub` v0.7.0 (optimizer off).

| Field | Value |
|---|---|
| Date | Airdrop day — block **14,403,948** (17 March 2022; registry headers this entry under May 2022) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | ApeCoin airdrop `AirdropGrapesToken` — `0x025C6da5BD0e6A5dd1350fda9e3B6a614B205a1F`; enabler: NFTX BAYC vault `0xEA47B64e1BFCCb773A0420247C0aa0a3C1D2E5C5` (impl `NFTXVaultUpgradeable` `0x73D2ff81…`) |
| Victim pool / vault | NFTX BAYC vault depositors — the BAYCs locked in the vault were the legitimate recipients of the 60,564 APE |
| Attacker | EOA `0x6703741e913a30D6604481472b6d81F3da45e6E8` (bought #1060); contract `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (ERC-3156 flash borrower + ERC-721 receiver) |
| Attack tx | `0xeb8c3bebed11e2e4fcd30cbfc2fb3c55c4ca166003c7f7d319e78eaab9747098` |
| Loss | **60,564 APE** (~$820K at ~$17/APE in the original reporting window; ~$350K net at Amber's $10 APE / $2,760 ETH; PoC: 60,564 APE) |
| Bug class | Airdrop design flaw — eligibility credited by *instantaneous* `ERC721Enumerable.balanceOf(msg.sender)` of vaulted/escrow NFTs that are ERC-3156 flash-loanable, with no re-entrancy / per-token claim guard |

## Sources (analysis articles)

1. **Amber Group** — *Reproducing the $APE Airdrop Flash Loan Arbitrage/Exploit*, 22 March 2022 — <https://medium.com/amber-group/reproducing-the-ape-airdrop-flash-loan-arbitrage-exploit-93f79728fcf5>
2. **CryptoPotato** — *How Someone Made $820K From ApeCoin's Airdrop Via Flashloan*, 18 March 2022 — <https://cryptopotato.com/how-someone-made-820k-from-apecoins-airdrop-via-flashloan/>
3. **Galaxy Digital Research** — *NFTs & DeFi — A Deep Dive* (ApeCoin airdrop case study) — <https://assets.ctfassets.net/h62aj7eo1csj/1881A2uTeuj8furTKFtY1O/d5f7ad416cfa8f5eb1c599c279a577b3/GLXY_NFTsDeFi_Whitepaper.pdf>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Amber Group — "Reproducing the $APE Airdrop Flash Loan Arbitrage/Exploit" (rewrite)

**NFTX** is one of the few platforms which allows users to **flash-loan ERC-721s** for certain purposes. From analysing the arbitrage/exploit transaction, we know that **5 vTokens were burned to redeem 5 Apes** — these steps actually burned **5.2 vTokens**. Later on, **6 Apes** (including the pre-owned ape) were sent to the NFTXVault to **mint 5.4 vTokens**. After paying the 5.2 loaned vTokens, **0.2 vTokens were swapped into ~14 ETH** at SushiSwap. Hence the bad actor chose to spend **106 ETH to purchase the 1060 BAYC** from OpenSea to use it for redemption/minting fees. With the 1060 BAYC in the Exp contract, we can redeem all available Apes from the NFTVault by calling **`NFTVault.flashLoan()`**. The exploiter **paid 106 ETH and walked away with 14.15 ETH + 60,564 APE**.

According to CoinMarketCap, APE was trading above **$10** during 3/18–3/20 and ETH was around $2,760 when the exploiter purchased #1060; the profit comes out to (($10 × 60,564) − ($2,760 × (106 − 14.15))) = **~$350k**. With the help of our in-house blockchain data analytics platform, we identified **8,647 of 10k BAYCs** as having been used to claim the free ApeCoin as of the end of Mar 21, 2022.

---

## 2. CryptoPotato — "How Someone Made $820K From ApeCoin's Airdrop Via Flashloan" (rewrite)

With the anticipation skyrocketing around BAYC's launch of a new token, an unknown user gamed the system and received more than **60,000 APE tokens**. After paying off the flash loan and the fees, they **netted $820,000 (almost 300 ETH)**.

They **bought NFT number 1060 from OpenSea** and used it as the flash loan fee to **flash loan 5.2 BAYC tokens from the NFTX Vault** — a platform allowing users to create liquid markets for illiquid NFTs: users deposit their NFTs into the vault and mint a fungible ERC20 token which can be redeemed for specific NFTs from the vault. The attacker used the borrowed BAYC tokens to **redeem the following BAYC NFTs — 7594, 8214, 9915, 8167, and 4755**. Owning so many BAYC NFTs allowed the attacker to **claim APE tokens for each**, resulting in a total of **60,564 APE**. They sold the majority on the market for ETH, then **minted BAYC NFTs to BAYC tokens** to pay back the flash loan and fees. Ultimately, they **netted 293 ETH**, worth just over $820,000.

Per CertiK: the `getClaimableTokenAmountAndGammaToClaim()` function in the `AirdropGrapesToken` contract calculates the amount of ApeCoin to claim based on how many NFTs the caller has — it **doesn't consider how long the caller owns those NFTs**.

---

## 3. Galaxy Digital Research — "NFTs & DeFi" (rewrite)

On **March 17, 2022**, BAYC and MAYC NFT holders became eligible for an airdrop of **ApeCoin (APE)**, the governance token of ApeCoin DAO. On the same day of the $APE airdrop, a user took out an **NFTX flash loan** to claim the airdrop for all the NFTs in the pool. First, the user **purchased Bored Ape #1060 on OpenSea**. Then they took out a **flash loan of 5.2 vTokens (BAYC)**, which they used to **redeem 5 Bored Apes**. After claiming the airdrop for the 5 borrowed apes plus the recently purchased ape, the user **sent all 6 of the apes back into the vault**, repaying the flash loan and selling the original purchased NFT through NFTX to cover the fees. By doing this, they **claimed 60,564 ApeCoin while being eligible for only 10,094** (from the single Ape they purchased earlier on OpenSea). After loan fees, transaction fees, and losses on the purchased Bored Ape, the exploiter's profit was estimated at **~$350k** (with a further estimate of ~$285,000 in other cuts). This event underscored some challenges with implementing DeFi mechanics into NFT protocols.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-05-Bayc_apecoin_exp` reproduces the airdrop claim on a mainnet fork at block **14,403,948**:

- The PoC's `ContractTest` (`0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`) is an **ERC-3156 flash-loan borrower + ERC-721 receiver**: it takes **5.2 vTokens** from the NFTX BAYC vault `0xEA47B64e1BFCCb773A0420247C0aa0a3C1D2E5C5` (impl `0x73D2ff81…`), redeems 5 BAYCs, claims from **`AirdropGrapesToken` `0x025C6da5BD0e6A5dd1350fda9e3B6a614B205a1F`**, and gets **60,564 APE** (`60,564,000,000,000,000,000,000` wei) — the entitlement for **6 BAYC** including the attacker's `#1060` (EOA `0x6703741e913a30D6604481472b6d81F3da45e6E8`).
- Live tx `0xeb8c3bebed11e2e4fcd30cbfc2fb3c55c4ca166003c7f7d319e78eaab9747098`; bought #1060 for **106 ETH**; 5.2 vTokens burned → 5 apes; 6 apes → 5.4 vTokens; 0.2 vTokens → ~14 ETH; **60,564 APE** claimed vs 10,094 legitimately owned.
- Registry notes: `AirdropGrapesToken` Solidity v0.8.10 (optimizer 200 runs), `NFTXVaultUpgradeable` v0.8.4 (opt 1000), `BoredApeYachtClub` v0.7.0 (optimizer off). Note: the registry's metadata labels this entry "May 2022", but the airdrop/claim window and block height (14,403,948) are **March 2022**; we follow the registry folder name for the entry id.
