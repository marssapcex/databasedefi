# 2026-07 — NFTAuctionMarketplace: NFT Auction Marketplace Exploit — Settle-Then-Cancel Double Payout Drains the Escrow Pool

**Incident summary:** The marketplace tracks each listing's escrowed BNB (the buyer's payment) in a single Sale struct keyed by saleId. completeAuction (called via buyNow) transfers the NFT to the buyer and pays the sale proceeds (minus a 2% fee) to the seller — but it never flips a "settled" flag or clears the sale record, only zeroing a couple of listing fields the way a normal sale completion is *supposed* to leave things. delist, meant to let a seller cancel an unsold listing and reclaim their NFT + refund the escrow, only checks ownerOf(tokenId) == msg.sender — which is now true for the buyer, since they just received the NFT from completeAuction. So the buyer, immediately after paying for and receiving the NFT, calls delist on the very same saleId and the marketplace pays out the entire original listing price a second time, funded out of its pooled BNB balance (other users' pending listings/bids — the pool is not per-listing-segregated). The PoC replays the exact on-chain attack, as both seller and buyer of a throwaway, self-minted NFT: 1. Flash-borrow 2.2176 WBNB from a Moolah/Lista pool, unwrap to

**Loss: 2.217610999999999999 BNB (~$4.15k) — the marketplace's *entire* escrowed BNB balance, drained to zero in one tx; attacker's net keep is 2.17325878 BNB (~$4.06k) after unwinding the flash loan.** Bug class: **vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/logic/state-update**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / block 110,900,319 (fork block 110,900,318) / 2026-07-19 12:36 UTC |
| Chain / block | BSC (chainId 56) / block 110,900,319 (fork block 110,900,318) / 2026-07-19 12:36 UTC |
| Vulnerable contract | NFT Auction Marketplace proxy — 0x46c958A169b9F2688E126080C4ec422956621e09 (AdminUpgradeabilityProxy); hidden implementation 0x3735eB3dC4A509573C3701EB6026C6897e1F044d (unverified) |
| Victim / pool | Escrows a listing; increments a global saleId counter and stores seller/NFT/price/deadline in a Sale record. Requires the caller to have approved the marketplace for the NFT (isApprovedForAll check, output.txt:1587). |
| Attacker | 0xeAAF475Db34fB66F098e51cBF0EEEff76f496974 |
| Attacker contract | one-shot factory deployed via CREATE in the exploit tx itself, at 0xFB301cC60d91E2275da60f51125A21c885772D08; it internally spawns a throwaway ERC721 + seller/buyer helper contracts and a flash-loan borrower contract via nested CREATEs |
| Attack tx | 0x79dbf5d676c1f1d89cabc046743746b828fc0fa4ed70854c8b77335cd1c194df |
| Loss | 2.217610999999999999 BNB (~$4.15k) — the marketplace's *entire* escrowed BNB balance, drained to zero in one tx; attacker's net keep is 2.17325878 BNB (~$4.06k) after unwinding the flash loan |
| Bug class | vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/logic/state-update |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-NFTAuctionMarketplace_exp/NFTAuctionMarketplace_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-NFTAuctionMarketplace_exp" (rewrite)

The marketplace tracks each listing's escrowed BNB (the buyer's payment) in a single Sale struct keyed by saleId. completeAuction (called via buyNow) transfers the NFT to the buyer and pays the sale proceeds (minus a 2% fee) to the seller — but it never flips a "settled" flag or clears the sale record, only zeroing a couple of listing fields the way a normal sale completion is *supposed* to leave things. delist, meant to let a seller cancel an unsold listing and reclaim their NFT + refund the escrow, only checks ownerOf(tokenId) == msg.sender — which is now true for the buyer, since they just received the NFT from completeAuction. So the buyer, immediately after paying for and receiving the NFT, calls delist on the very same saleId and the marketplace pays out the entire original listing price a second time, funded out of its pooled BNB balance (other users' pending listings/bids — the pool is not per-listing-segregated). The PoC replays the exact on-chain attack, as both seller and buyer of a throwaway, self-minted NFT: 1. Flash-borrow 2.2176 WBNB from a Moolah/Lista pool, unwrap to

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-NFTAuctionMarketplace_exp`: loss 2.217610999999999999 BNB (~$4.15k) — the marketplace's *entire* escrowed BNB balance, drained to zero in one tx; attacker's net keep is 2.17325878 BNB (~$4.06k) after unwinding the flash loan; date BSC (chainId 56) / block 110,900,319 (fork block 110,900,318) / 2026-07-19 12:36 UTC.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/logic/state-update`.
