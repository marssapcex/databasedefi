# 2022-07 — Quixotic (Optimism): `fillSellOrder` checks the seller's signature but not the buyer's, so the attacker lists a junk NFT and pulls any approved wallet's OP allowance

**Incident summary:** **Quixotic** is the largest NFT marketplace on **Optimism**. Its **`ExchangeV4`** contract — `0x065e8A87b8F11aED6fAcf9447aBe5E8C5D7502b6` (Solidity v0.8.9, optimizer 10,000 runs) — exposes **`fillSellOrder()`**, which takes a **`buyer` parameter** that is **not part of the signed order** (only the **seller's** signature is verified — "there's a signature check for the seller but there isn't one for the buyer"). On **1 July 2022** an attacker (`0x0A0805082EA0fc8bfdCc6218a986efda6704eFE5`) exploited this:
1. **minted their own ERC-1155** (token `0xbe81eabDBD437CbA43E4c1c330C63022772C2520`, tokenId 1 — "junk" NFT) and **listed it for sale** on Quixotic;
2. called **`fillSellOrder`** **passing an arbitrary victim as the `buyer`** — the contract, which the victim had **previously approved for ERC-20 spending** (as every marketplace user does), **pulled the victim's approved token balance** to the attacker (minus a maker fee to `0xeC1557A67d4980C948cD473075293204F4D280fd`), while "delivering" the attacker's junk NFT to the victim;
3. repeated across many approving wallets. In the single-victim PoC (`2022-07-Quixotic_exp`, fork block **13,591,383**, Optimism), the victim `0x4D9618239044A2aB2581f0Cc954D28873AFA4D7B` had a **1,999,995 OP** allowance and held **2,736.19 OP** — all **2,667.79 OP drained** after the 2.5% maker fee. The wider campaign drained **many approved wallets for a reported ≈$100K–$1M total** (earlier reports: "~$100k"; Chinese analysis says ~$100k; coin reports of ~$1M total have been cited).

Quixotic confirmed the exploit ("a recent update to our marketplace contract was exploited, allowing a hacker to steal approved ERC-20 tokens"), **refunded approximately $145,000 to 870 wallets**, paused the marketplace and put the exploited contract on hold; **NFTs were not affected**. Attacker proceeds were moved to **Tornado Cash**. The root cause — **incomplete signature coverage: the value-bearing `buyer` parameter sits outside the signed struct** — is a signature-scope confusion enabling allowance theft.

| Field | Value |
|---|---|
| Date | 1 July 2022 (fork block **13,591,383**) |
| Chain / block | Optimism |
| Vulnerable contract | Quixotic `ExchangeV4` `0x065e8A87b8F11aED6fAcf9447aBe5E8C5D7502b6` (Solidity v0.8.9+commit.e5eed63a, optimizer 10,000 runs) — `fillSellOrder` verifies seller signature only |
| Victim (PoC) | `0x4D9618239044A2aB2581f0Cc954D28873AFA4D7B` — 1,999,995 OP allowance to the exchange, held 2,736.19 OP → **2,667.79 OP drained** |
| Payment token drained | OP `0x4200000000000000000000000000000000000042` |
| Attacker | `0x0A0805082EA0fc8bfdCc6218a986efda6704eFE5`; dummy NFT ERC-1155 `0xbe81eabDBD437CbA43E4c1c330C63022772C2520` tokenId 1; maker-fee recipient `0xeC1557A67d4980C948cD473075293204F4D280fd` (68.40 OP = 2.5%) |
| Attack tx / date | Optimism, July 2022; PoC fork block 13,591,383 |
| Loss | **PoC: 2,667.79 OP** from one victim; wider campaign **≈$100K reported** (some sources up to ~$1M); Quixotic refunded **~$145,000 to 870 wallets** |
| Bug class | Incomplete signature coverage — a value-bearing parameter (`buyer`) is outside the signed struct, enabling allowance theft / signature-scope confusion |

## Sources (analysis articles)

1. **Zoumana Cisse (Block Magnates)** — *Going over the $100k Quixotic exploit*, 5 July 2022 — <https://blog.blockmagnates.com/quixotic-the-optimism-nft-marketplace-exploit-walkthrough-953d9516d1f0>
2. **CoinYuppie** — *Quixotic project of Optimism chain suffered from hacker incident analysis*, 2 July 2022 — <https://coinyuppie.com/quixotic-project-of-optimism-chain-suffered-from-hacker-incident-analysis/>
3. **The Crypto Times** — *Optimism's Quixotic NFT Marketplace Exploited Losing ERC-20 Tokens*, 2 July 2022 — <https://www.cryptotimes.io/2022/07/02/optimisms-quixotic-nft-marketplace-exploited-losing-erc-20-tokens/>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Block Magnates — "Going over the $100k Quixotic exploit" (rewrite)

On **July 1st, 2022**, Quixotic was exploited for **~$100k**. This happened due to a **missing signature check in the `fillSellOrder()` function**. The attacker was able to mint NFTs, list them for sale on the marketplace, and then **choose any victim to swap the listed NFTs for tokens within the victim's wallet**. Look at the function in question: notice that there's a **signature check for the seller**, but there **isn't one for the buyer**. From an attacker's perspective, they can mint and list their own NFT collection, list it up for sale, and then invoke this function by passing it the address of a user. Quixotic will then move the funds (which the user has signed for previously) to the attacker's wallet in exchange for the NFT that they minted — all without the victim knowing. Patching this exploit is simple: introduce a check for the buyer's signature before executing the sale.

---

## 2. CoinYuppie — "Quixotic project of Optimism chain suffered from hacker incident analysis" (rewrite)

1. The attacker first creates an NFT attack contract.
2. Because the user has **over-authorized the ERC-20 token to ExchangeV4** (the attacked contract), and ExchangeV4 has loopholes, the attacker uses the ExchangeV4 contract's **`fillSellOrder`** function for NFT order creation to **transfer the tokens authorized by the user to the ExchangeV4 contract** by selling the NFT in the attack contract to the user.
3. After the attack is complete, the attacker transfers the stolen assets to **Tornado Cash**.

The attack mainly utilizes the fact that **the NFT order address created in the ExchangeV4 contract can be specified**, and **only the seller's signature is verified** in the transaction before the transfer is made. As a result, when the user authorizes the ERC-20 token to ExchangeV4, the attacker can create their own NFTs to trade unilaterally, transferring fake NFTs to users in exchange for tokens authorized by the user to the ExchangeV4 contract. In `fillSellOrder`, the attacker can specify the NFT address for sale, and **only the attacker's signature is verified in the verification; the buyer's signature is not verified**. Then the attacker can pass the verification and transfer the NFT of the attacking contract to the buyer when calling `_fillSellOrder`, and execute `_sendERC20PaymentsWithRoyalties` to transfer the ERC-20 tokens authorized by the buyer to the contract. The Chengdu Chain Security team recommends: verify the signatures of **both buyers and sellers**; users should avoid excessive authorization; audit before launch.

---

## 3. The Crypto Times — "Optimism's Quixotic NFT Marketplace Exploited" (rewrite)

After Twitter user Apetimism pointed out the breach, Quixotic, the largest NFT marketplace operating on Optimism, confirmed that a **recent contract update was exploited**, resulting in the loss of **ERC-20 tokens**. "We can confirm that a recent update to our marketplace contract was exploited, allowing a hacker to **steal approved ERC-20 tokens**. We will be refunding all stolen ERC-20 tokens. NFTs remain safe and are not affected by the exploit. All marketplace activity remains paused." According to Apetimism, attackers apparently targeted Quixotic's **"Offer" feature** and stole **$100,000**; an attacker deployed a contract to bypass some logic on Quixotic's smart contract over the offering feature, letting them steal all the tokens used in any offer on Quixotic in any currency. The team advised users to **cancel their offers** as soon as possible; all marketplace operations were halted. Quixotic made good to affected clients, **returning approximately $145,000 to 870 wallets**; the exploited contract was put on hold indefinitely; the attack had no effect on listed NFTs.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-07-Quixotic_exp` forks Optimism at block **13,591,383**:

- The attacker signs a **sell order for their own dummy ERC-1155** (`0xbe81eabDBD437CbA43E4c1c330C63022772C2520`, tokenId 1) and calls **`ExchangeV4.fillSellOrder`** with **`buyer = 0x4D9618239044A2aB2581f0Cc954D28873AFA4D7B`** — a wallet that had approved the marketplace for 1,999,995 OP and held **2,736.19 OP**. The order settles: the victim's **2,667.79 OP** is pulled to the attacker (68.40 OP = 2.5% maker fee to `0xeC1557A6…80fd`), and the junk NFT is sent to the victim.
- Live: attacker `0x0A0805082EA0fc8bfdCc6218a986efda6704eFE5`; the exploit hit many approving wallets (~**$100K** reported, up to ~$1M in some coverage); Quixotic refunded **~$145,000 to 870 wallets**; stolen funds to Tornado Cash.
- Registry notes: `ExchangeV4` Solidity v0.8.9, optimizer 10,000 runs; bug class "incomplete signature coverage — a value-bearing parameter (`buyer`) is outside the signed struct".
