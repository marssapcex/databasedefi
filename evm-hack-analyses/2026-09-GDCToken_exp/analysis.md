# 2026-09 — GDCToken: GDCToken — sell-tax credits 30% to the pair then burns 100% from it and sync()s

**Incident summary:** GDC is a BSC “deposit / deflation / node-reward” token paired against WBNB. Ordinary buys from the pair revert BuyingProhibited. Sells into the pair run swapSellAward: 70% of the seller’s GDC is pulled to the token, 30% is what actually arrives at the pair — but _burnSellAgainstPair then moves the entire original amount from the pair to 0xdEaD and calls pair.sync(). The attacker: 1. Deploys helper contracts whose constructors send the on-chain minAmount (0.1 BNB) into GDC.receive(). isContract is EXTCODESIZE > 0, which is 0 during construction, so the EOA-only deposit check is skipped and addLiquidityUnlockTime[helper] is set. 2. Buys GDC from the pair. Because the helper has a deposit record, _update sets isRemove = true even though no LP was burned — BuyingProhibited never fires. 3. Sells the seed GDC. During the sell-tax BNB callback (_sendBNB → referrer receive()), a second helper dumps 365 WBNB into the pair (buying ~1.63B GDC) before the burn. 4. _burnSellAgainstPair then destroys the full nominal seed sell (~221M GDC) from the pair and syncs. The remaining 30% (~66M, plus the

**Loss: Pair drained 38.075473326480291171 WBNB (~$27k). PoC attacker profit 35.153338226531554776 WBNB after a 0.2 WBNB V3 flash fee. Live tx netted ~35.34 BNB..** Bug class: **vuln/logic/fee-calculation · vuln/logic/incorrect-state-transition · vuln/reentrancy/single-function · vuln/access-control/broken-logic**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / attack block 121,253,214 / fork 121,253,213 / 2026-09-11 |
| Chain / block | BSC (chainId 56) / attack block 121,253,214 / fork 121,253,213 / 2026-09-11 |
| Vulnerable contract | GDCToken — 0xE3342358E7CcBAEbDD1139aD0274c53c5b3EF822 |
| Victim / pool | PancakeSwap V2 GDC/WBNB — 0x9CD8D04C30ED78AfeF7eD00Ab1A2a028d476331C (token0=WBNB, token1=GDC) |
| Attacker | 0xe327b58233DE729D58d35e36E4B6D45c8e00cDbb |
| Attacker contract | 0x5fe1deb9d9a58e9424b7fafc77494ff782b7dc14 (live CREATE from the EOA; Foundry deploys the reconstructed GDCExploit to the same address) |
| Attack tx | 0xf12ccb683c51cc1c5907d362f3219b3a49a597be1fdfe1fb36bb2361bb3db877 |
| Loss | Pair drained 38.075473326480291171 WBNB (~$27k). PoC attacker profit 35.153338226531554776 WBNB after a 0.2 WBNB V3 flash fee. Live tx netted ~35.34 BNB. |
| Bug class | vuln/logic/fee-calculation · vuln/logic/incorrect-state-transition · vuln/reentrancy/single-function · vuln/access-control/broken-logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-GDCToken_exp/GDCToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-GDCToken_exp" (rewrite)

GDC is a BSC “deposit / deflation / node-reward” token paired against WBNB. Ordinary buys from the pair revert BuyingProhibited. Sells into the pair run swapSellAward: 70% of the seller’s GDC is pulled to the token, 30% is what actually arrives at the pair — but _burnSellAgainstPair then moves the entire original amount from the pair to 0xdEaD and calls pair.sync(). The attacker: 1. Deploys helper contracts whose constructors send the on-chain minAmount (0.1 BNB) into GDC.receive(). isContract is EXTCODESIZE > 0, which is 0 during construction, so the EOA-only deposit check is skipped and addLiquidityUnlockTime[helper] is set. 2. Buys GDC from the pair. Because the helper has a deposit record, _update sets isRemove = true even though no LP was burned — BuyingProhibited never fires. 3. Sells the seed GDC. During the sell-tax BNB callback (_sendBNB → referrer receive()), a second helper dumps 365 WBNB into the pair (buying ~1.63B GDC) before the burn. 4. _burnSellAgainstPair then destroys the full nominal seed sell (~221M GDC) from the pair and syncs. The remaining 30% (~66M, plus the

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-GDCToken_exp`: loss Pair drained 38.075473326480291171 WBNB (~$27k). PoC attacker profit 35.153338226531554776 WBNB after a 0.2 WBNB V3 flash fee. Live tx netted ~35.34 BNB.; date BSC (chainId 56) / attack block 121,253,214 / fork 121,253,213 / 2026-09-11.
- Registry classes: `vuln/logic/fee-calculation · vuln/logic/incorrect-state-transition · vuln/reentrancy/single-function · vuln/access-control/broken-logic`.
