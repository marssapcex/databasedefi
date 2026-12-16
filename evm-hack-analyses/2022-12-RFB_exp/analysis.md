# 2022-12 — RFB (Roast Football): the "lucky buyer" jackpot is `keccak256(block.number, block.timestamp, buyer, _balances[pair])` — with the pair balance attacker-controlled, buying in 1-wei-decremented sizes brute-forces the 1-in-10 jackpot and pays up to 10 real ETH from the Plazz distributor — +12.17 WBNB per flash-loaned tx

**Incident summary:** **`RFB`** ("Roast Football", `0x26f1457f067bF26881F311833391b52cA871a4b5`, Solidity v0.8.16, optimizer 200 runs) is a meme token with a built-in "lucky buyer" lottery. On **every buy from the AMM pair**, `_transferFrom` calls `luckyNum[recipient].push(randMod(recipient, amount))`. `randMod` derives a "random" number from **`uint(keccak256(abi.encodePacked(block.number, block.timestamp, buyer, _balances[pair])))`** and, with a **1-in-10 probability** (`randnum % 10 == 8`), pays the buyer **up to 10 real ETH** out of the external **`DividendDistributor`** ("Plazz" jackpot pool) `0x2BD049f1a6A4e93421D93d72AfB7Cb22Cd958c43` — *instantly, in the same transaction*. Every input is either fixed within a block (`block.number`, `block.timestamp`, `buyer`) or **fully controlled by the attacker** (`_balances[pair]` shifts deterministically with the size of the buy), so the attacker doesn't gamble — it **searches**: it flash-loans WBNB, then loops over **50 candidate buy sizes** (decrementing the input by 1 wei each time), buying and selling RFB each time and keeping only the iterations where the brute-forced seed lands on the jackpot (`for (i=0;i<50;i++) try this.check(20e18 - i) {} catch {}`). There is **no buy/sell cooldown**.

Attack (BSC, fork block **23,649,423**, ~5 December 2022; reference tx `0xcc8fdb3c6af8bb9dfd87e913b743a13bbf138a143c27e0f387037887d28e3c7a`; DODO `DPPAdvanced` `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4`; RFB/WBNB pair `0x03184AAA6Ad4F7BE876423D9967d1467220a544e`; BlockSec reference <https://twitter.com/BlockSecTeam/status/1599991294947778560>): a single flash-loaned tx captures **+12.171906 WBNB** net (≈ $3.6K at Dec-2022 BNB price); the live attacker repeated the pattern across many txs.

**Loss (this PoC): +12.171906 WBNB net profit in one flash-loaned transaction.** Bug class: **predictable / brute-forceable on-chain randomness funding a real-ETH reward, with no buy/sell cooldown**.

| Field | Value |
|---|---|
| Date | ~Dec 5, 2022 (fork block **23,649,423**) |
| Chain / block | BSC |
| Vulnerable contract | `RFB` `0x26f1457f067bF26881F311833391b52cA871a4b5` (v0.8.16, optimizer 200) — `randMod` lottery |
| Drained pool / reward source | `DividendDistributor` ("Plazz") `0x2BD049f1a6A4e93421D93d72AfB7Cb22Cd958c43` |
| RFB/WBNB pair | PancakeSwap V2 `0x03184AAA6Ad4F7BE876423D9967d1467220a544e` |
| Flash-loan source | DODO `DPPAdvanced` `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` |
| Reference tx | `0xcc8fdb3c6af8bb9dfd87e913b743a13bbf138a143c27e0f387037887d28e3c7a` |
| Loss | **+12.171906 WBNB PoC net (≈ $3.6K)** |
| Bug class | Predictable / brute-forceable on-chain randomness funding a real-ETH reward |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RFB_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **BlockSec** — RFB jackpot exploit alert — <https://twitter.com/BlockSecTeam/status/1599991294947778560>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RFB_exp" (rewrite)

On every buy from the pair, RFB's `_transferFrom` pushes `randMod(recipient, amount)` where `randMod = keccak256(block.number, block.timestamp, buyer, _balances[pair])`. If `randnum % 10 == 8`, it pays up to 10 real ETH from the Plazz `DividendDistributor` in the same tx. The attacker controls `_balances[pair]` by choosing the buy size, so it flash-loans WBNB and loops 50 sizes (20e18 − i) buying/selling RFB, keeping iterations where the seed hits. No cooldown. One flash-loaned tx → **+12.171906 WBNB**.

---

## 2. BlockSec — RFB jackpot exploit alert (rewrite)

BlockSec flagged the RFB "lucky buyer" payout as brute-forceable on-chain randomness.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-RFB_exp` forks BSC at block **23,649,423**:

- PoC: DODO flash loan → 50 candidate buys (20e18 − i) scanning `randMod` → jackpot payouts from Plazz → **+12.171906 WBNB** (tx `0xcc8fdb3c…3c7a`).
- Registry notes: RFB v0.8.16 optimizer 200; DPP v0.6.9; bug class "predictable / brute-forceable on-chain randomness funding a real-ETH reward, with no buy/sell cooldown".
