# 2026-06 — LBP: LBP (Little Boy Plus) Exploit — Reserve-Manipulated LP-Credit Inflates Mining Rewards Minted Into the Pool

**Incident summary:** 1. LBP is an immutable ERC-20 whose mining/hashrate accounting lives in a sibling contract LBPHashrate. Adding LP to the LBP/USDT pair grants the LP source *hashrate*, and hashrate accrues a continuously-minted LBP mining reward (mintReward). LBP.balanceOf() is overridden to return raw + pendingRewards (src_LBP.sol#L1672-L1683). 2. The fatal accounting choice: when LP is settled, LBPHashrate.notifyCredit computes the credited hashrate as hashAmount = 2 × lpDelta × currentRUsdt / currentTotalLp using the pool's settle-time reserves (src_LBPHashrate.sol#L342-L364). LBP's own source even documents that the stage-time reserve snapshot was deliberately removed, "open[ing] a self-inflation surface … only profitable when alice controls a significant fraction of the pool" (src_LBP.sol#L237-L243). 3. The attacker borrows 7,772,960 USDT from Moolah and takes 34,088,305 USDT transiently from the Pancake Vault, then buys 15,000,000 USDT worth of LBP (output.txt:1972), crashing the pair's LBP reserve from ~10,745 LBP down to ~307.78 LBP while inflating the USDT reserve to ~15,441,282 USDT (output

**Loss: 610.56 BNB total (≈ 592.41 BNB to the profit receiver + 5 BNB builder tip + gas/dust). Net asserted profit to 0x515788…: 592.411358371332352817 BNB.** Bug class: **vuln/oracle/price-manipulation · vuln/logic/state-update**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork block 104,727,183 / June 2026 |
| Chain / block | BSC (chainId 56) / fork block 104,727,183 / June 2026 |
| Vulnerable contract | LBP (Little Boy Plus) — 0x88886f0fD371dfF856291bAdcEd45922bC888888 and its mining sibling LBPHashrate — 0x5E3cBc82D020be91a989Eb747934104E9AB585Fe |
| Victim / pool | LBP/USDT PancakeSwap V2 pair — 0x00e3Ea08fD8CBaD955Ec5d2292Ad637670c31524 |
| Attacker | 0xb26DFE6b6180A30e2A2D9826867cc7e06631825a |
| Attacker contract | coordinator 0x5449ded887576f43Fc339851e942eBc1E6F8118b (deployed via 0x202bA7498C65F9F5C49b9c90953B562F9e0538FB) |
| Attack tx | 0x55856d9fda4c5be5193561c7d775e823c3d6e499da44aab9da963daf61c50b0c |
| Loss | 610.56 BNB total (≈ 592.41 BNB to the profit receiver + 5 BNB builder tip + gas/dust). Net asserted profit to 0x515788…: 592.411358371332352817 BNB |
| Bug class | vuln/oracle/price-manipulation · vuln/logic/state-update |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-LBP_exp/LBP_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-LBP_exp" (rewrite)

1. LBP is an immutable ERC-20 whose mining/hashrate accounting lives in a sibling contract LBPHashrate. Adding LP to the LBP/USDT pair grants the LP source *hashrate*, and hashrate accrues a continuously-minted LBP mining reward (mintReward). LBP.balanceOf() is overridden to return raw + pendingRewards (src_LBP.sol#L1672-L1683). 2. The fatal accounting choice: when LP is settled, LBPHashrate.notifyCredit computes the credited hashrate as hashAmount = 2 × lpDelta × currentRUsdt / currentTotalLp using the pool's settle-time reserves (src_LBPHashrate.sol#L342-L364). LBP's own source even documents that the stage-time reserve snapshot was deliberately removed, "open[ing] a self-inflation surface … only profitable when alice controls a significant fraction of the pool" (src_LBP.sol#L237-L243). 3. The attacker borrows 7,772,960 USDT from Moolah and takes 34,088,305 USDT transiently from the Pancake Vault, then buys 15,000,000 USDT worth of LBP (output.txt:1972), crashing the pair's LBP reserve from ~10,745 LBP down to ~307.78 LBP while inflating the USDT reserve to ~15,441,282 USDT (output

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-LBP_exp`: loss 610.56 BNB total (≈ 592.41 BNB to the profit receiver + 5 BNB builder tip + gas/dust). Net asserted profit to 0x515788…: 592.411358371332352817 BNB; date BSC (chainId 56) / fork block 104,727,183 / June 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/logic/state-update`.
