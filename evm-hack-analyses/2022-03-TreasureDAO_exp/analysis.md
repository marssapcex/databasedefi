# 2022-03 — TreasureDAO Marketplace: `buyItem` prices an ERC-721 as `_pricePerItem × _quantity` with `_quantity = 0`, so every listed NFT is free

**Incident summary:** **Treasure DAO** runs the largest NFT marketplace on **Arbitrum** (payment token **MAGIC**). On **2–3 March 2022** an attacker exploited **`TreasureMarketplaceBuyer.buyItem()`** — the public buy router at `0x812cdA2181ed7c45a35a691E0C85E231D218E273`, wrapping **`TreasureMarketplace`** `0x2E3b85F85628301a0Bce300Dee3A6B04195A15Ee`. The buy path computes the total price as **`totalPrice = _pricePerItem * _quantity`** but **never checked `_quantity > 0`**; the inner marketplace moved a full **ERC-721** token regardless of quantity, and `require(listedItem.quantity >= _quantity, "not enough quantity")` passes trivially for `_quantity = 0` (and an ERC-721 has no real quantity). The attacker therefore called `buyItem` with a valid **NFT token and token ID but `_quantity = 0`**, paying **0 MAGIC** but receiving the NFT (e.g. **SmolBrain #3557**, listed by `0x52B24BecaE3fa1036cA0e956cd987D48A8f0e165` at **6,969 MAGIC** — the PoC's fork at block **7,322,694** buys it with `6969 × 0 = 0` payment). In the live incident the exploiter `0x4642d9d9a434134cb005222ea1422e1820508d7b` used `buyItem` on `TreasureMarketplaceBuyer` at tx `0x82a5ff772c186fb3f62bf9a8461aeadd8ea0904025c3330a4d247822ff34bc02`: **17 Smol Brains** were stolen (PeckShield counted **more than 100 NFTs** from several collections); at listed prices the 17 Smols were **426,511.38 MAGIC (~$1.4M)**. The marketplace was **paused** and TreasureDAO's co-founder told users to **delist everything**; by **3 March** the attacker had **begun returning the stolen NFTs**, and MAGIC (which fell from ~$3.8 to ~$2.6) recovered ~40%. The same week's SlowMist analysis stresses the missing zero-quantity check as the root cause. The registry PoC (`2022-03-TreasureDAO_exp`) reproduces the free purchase of one listed SmolBrain at block 7,322,694, Arbitrum (Solidity 0.8.7, optimizer 200 runs).

| Field | Value |
|---|---|
| Date | 2–3 March 2022 (fork block **7,322,694**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `TreasureMarketplaceBuyer` (public buy router) `0x812cdA2181ed7c45a35a691E0C85E231D218E273`, wrapping `TreasureMarketplace` `0x2E3b85F85628301a0Bce300Dee3A6B04195A15Ee` (Solidity v0.8.7, optimizer 200 runs) |
| Victim listing (PoC) | SmolBrain collection `0x6325439389E0797Ab35752B4F43a14C004f22A9c`, token #3557, listed by `0x52B24BecaE3fa1036cA0e956cd987D48A8f0e165` at 6,969 MAGIC |
| Attacker | live exploiter `0x4642d9d9a434134cb005222ea1422e1820508d7b`; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (implements `onERC721Received`) |
| Attack tx | `0x82a5ff772c186fb3f62bf9a8461aeadd8ea0904025c3330a4d247822ff34bc02` (Arbitrum) |
| Loss | **17 Smol Brains** stolen (PeckShield: >100 NFTs across collections); at listed prices 426,511.38 MAGIC (~**$1.4M**); PoC: 1 SmolBrain for 0 MAGIC |
| Bug class | Marketplace buy path: caller-controlled `_quantity` multiplied into the payment (`totalPrice = _pricePerItem * _quantity`), with no `_quantity > 0` floor, while the inner marketplace moves a full ERC-721 token regardless of `_quantity`. Passing `_quantity = 0` yields zero payment but a valid sale. |

## Sources (analysis articles)

1. **SlowMist** — *Analysis of the TreasureDao Zero Fee Exploit*, 4 March 2022 — <https://slowmist.medium.com/analysis-of-the-treasuredao-zero-fee-exploit-73791f4b9c14>
2. **PeckShield** — *@TreasureDAO marketplace exploit*, 3 March 2022 — <https://x.com/peckshield/status/1499102319541217285>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. SlowMist — "Analysis of the TreasureDao Zero Fee Exploit" (rewrite)

When looking at the **`TreasureMarketplace`** contract: if the incoming **`_quantity`** parameter is **0**, you can directly pass `require(listedItem.quantity >= _quantity, "not enough quantity")` and enter the transfer-NFT process, since there is no ERC-721 standard check. The number of NFT transfers checked is by quantity, so even if the incoming `_quantity` parameter is 0, **ERC-721 standard NFTs can still be transferred**. The formula for calculating the price an NFT is **`totalPrice = _pricePerItem * _quantity`**, so the price of buying an NFT is calculated as **0**, resulting in **all ERC-721 standard NFTs on the market being purchased for free**.

**Exploited transaction:** `0x82a5ff772c186fb3f62bf9a8461aeadd8ea0904025c3330a4d247822ff34bc02`. **Exploiter address:** `0x4642d9d9a434134cb005222ea1422e1820508d7b`. As the trace shows, the attacker calls the **`buyItem`** function in the `TreasureMarketplaceBuyer` contract and sets the incoming `_quantity` parameter to **0**. Because all the token transfers are 0, the attacker successfully purchased NFT tokenID **3557** without paying anything. The main cause is a **failure to recognize that the incoming `_quantity` parameter is not 0 prior to the transfer of NFTs**. As a result, NFTs were directly transferred when calculating the price for purchases since the calculated fees were 0. SlowMist recommends checking the incoming amount before initiating the transfer.

---

## 2. PeckShield — alert thread (rewrite)

PeckShield's analysis of the TreasureDAO exploit: "Call `buyItem()` with valid NFT token and NFT ID, but w/ **invalid ZERO quantity**; Treasure Marketplace sells the NFT but **charges ZERO MAGIC** (due to ZERO quantity)." PeckShield reported that **more than 100 NFTs** from several collections had been stolen from the Treasure marketplace, and that the hack was made possible by a bug in **distinguishing ERC-721 from ERC-1155 in `buyItem()`**: the code "miscalculated the price of ERC721 as ERC1155 with the (untrusted) given 0 quantity". Treasure DAO co-founder John Patten confirmed the exploit and said the team would cover the costs — "I will personally give up all of my Smols to repair this". The hack triggered a sharp fall in MAGIC from ~$3.8 to ~$2.6; hours later the hacker began returning the stolen Smol Brains, and the token recovered ~40%. Treasure advised users to "delist everything", paused the marketplace, and later said it had identified the issue.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-TreasureDAO_exp` reproduces the free purchase exactly on an Arbitrum fork at block **7,322,694**:

- `buyItem` is called on `TreasureMarketplaceBuyer` `0x812cdA21…E273` for **SmolBrain #3557** (collection `0x63254393…2A9c`, listed by `0x52B24Bec…e165` at **6,969 MAGIC**) with `_quantity = 0`: `totalPrice = 6969 × 0 = 0`; the inner `TreasureMarketplace` `0x2E3b85F8…15Ee` still transfers the ERC-721 to the caller (the PoC contract implements `onERC721Received` to accept it).
- Live: exploiter `0x4642d9d9a434134cb005222ea1422e1820508d7b`, tx `0x82a5ff77…bc02`; **17 Smol Brains** stolen (426,511.38 MAGIC ≈ **$1.4M** at listed prices; PeckShield counted >100 NFTs); NFTs later returned by the attacker; marketplace paused; MAGIC ~$3.8 → ~$2.6 → ~$3.3.
- Registry notes: Solidity v0.8.7+commit.e28d00a7, optimizer 200 runs; payment token MAGIC `0x539bDe0d7Dbd336b79148AA742883198BBF60342`.
