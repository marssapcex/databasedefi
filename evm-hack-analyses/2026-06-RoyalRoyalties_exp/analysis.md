# 2026-06 — RoyalRoyalties: RoyalRoyalties Exploit — Zero-Amount ERC-1155 Batch Transfer Inflates tierBalanceOf 100×

**Incident summary:** 1. Royal1155LDA is an ERC-1155 that keeps a *custom* per-tier balance ledger (_BALANCES_[tierId][owner]) on top of standard ERC-1155 balances. The Royalties contract reads this ledger via tierBalanceOf to pay royalty deposits out pro-rata to the holders of a tier. 2. The transfer hook _beforeTokenTransfer (contracts_ldas_Royal1155LDA.sol:744-830) iterates over the ids[] array of a batch transfer and increments the receiver's per-tier balance for every entry — without ever inspecting amounts[i]. A batch item with amounts[i] == 0 still bumps _BALANCES_[tierId][to] by one. 3. The sender-side decrement is *skipped* in a specific state: when the _OWNED_TOKENS_ backfill is still in progress (!_IS_OWNED_TOKENS_BACKFILL_COMPLETE_) and the sender's tier balance is already zero, the "insufficient balance" branch is bypassed (:776-801). At the fork block getIsOwnedTokensBackfillComplete() returns false (output.txt:49), so a zero-balance sender can send freely. 4. The attacker therefore calls safeBatchTransferFrom with 100 copies of the same tier-42 LDA id and 100 zero amounts (RoyalRoyalties_ex

**Loss: 261,162.93 USDC — drained from the Royalties payout float on Polygon.** Bug class: **vuln/logic/missing-check · vuln/logic/wrong-condition**.

| Field | Value |
|---|---|
| Date | Polygon (chainId 137) / fork 89,018,050 / June 2026 |
| Chain / block | Polygon (chainId 137) / fork 89,018,050 / June 2026 |
| Vulnerable contract | Royal1155LDA (logic impl) — 0xd5b297c08d890376b6cbdba6023a39ffbdf65c78, behind proxy 0x7c885c4bFd179fb59f1056FBea319D579A278075 |
| Victim / pool | Royalties proxy USDC balance — ~261,170.86 USDC of un-disbursed royalty deposits |
| Attacker | 0xbd829aa63311bb1e3c0ea58a7193364de670bd56 |
| Attacker contract | 0x11ca9155aedfeb6772df5ea42ff714db7fba6adb |
| Attack tx | 0x7a92106f145045b7a2bdce60a22109739f9b0cd0185bf16ff83fd1fac98cb42e |
| Loss | 261,162.93 USDC — drained from the Royalties payout float on Polygon |
| Bug class | vuln/logic/missing-check · vuln/logic/wrong-condition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-RoyalRoyalties_exp/RoyalRoyalties_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-RoyalRoyalties_exp" (rewrite)

1. Royal1155LDA is an ERC-1155 that keeps a *custom* per-tier balance ledger (_BALANCES_[tierId][owner]) on top of standard ERC-1155 balances. The Royalties contract reads this ledger via tierBalanceOf to pay royalty deposits out pro-rata to the holders of a tier. 2. The transfer hook _beforeTokenTransfer (contracts_ldas_Royal1155LDA.sol:744-830) iterates over the ids[] array of a batch transfer and increments the receiver's per-tier balance for every entry — without ever inspecting amounts[i]. A batch item with amounts[i] == 0 still bumps _BALANCES_[tierId][to] by one. 3. The sender-side decrement is *skipped* in a specific state: when the _OWNED_TOKENS_ backfill is still in progress (!_IS_OWNED_TOKENS_BACKFILL_COMPLETE_) and the sender's tier balance is already zero, the "insufficient balance" branch is bypassed (:776-801). At the fork block getIsOwnedTokensBackfillComplete() returns false (output.txt:49), so a zero-balance sender can send freely. 4. The attacker therefore calls safeBatchTransferFrom with 100 copies of the same tier-42 LDA id and 100 zero amounts (RoyalRoyalties_ex

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-RoyalRoyalties_exp`: loss 261,162.93 USDC — drained from the Royalties payout float on Polygon; date Polygon (chainId 137) / fork 89,018,050 / June 2026.
- Registry classes: `vuln/logic/missing-check · vuln/logic/wrong-condition`.
