# 2024-09 — DOGGO (ETH): the token's tax auto-sell is triggered whenever **its own DOGGO balance** crosses `_taxSwapThreshold` — a balance **anyone can push over by simply sending DOGGO to the contract** — so the attacker arms a forced fixed-size dump (`_maxTaxSwap` = 4.2069e18 DOGGO) and brackets it with their own trades: flash 7.5432e18 DOGGO, donate, sell to trigger, buy back cheap: +2.7177 ETH

**Incident summary:** **DOGGO** (`0x240Cd7b53d364a208eD41f8cEd4965D11F571B7a`, Ethereum, Solidity v0.8.25, optimizer 200) is a 9-decimal meme tax token (total supply 420.69B) with an auto-swap-the-tax-to-ETH feature: inside every `_transfer` it checks whether **its own DOGGO balance** crossed `_taxSwapThreshold` (4,206,900,000 DOGGO = 4.2069e18); if so, on a **sell** it dumps up to `_maxTaxSwap` (also 4.2069e18) DOGGO into the **only** pool via `swapExactTokensForETHSupportingFeeOnTransferTokens` (DOGGO.sol:266-287, 304-316). By the fork block the live tax is 0% (`_buyCount` past `_reduceSellTaxAt = 35`) but the contract had accumulated `2.8546e18` DOGGO of historical tax — just below threshold. **The fatal property: anyone can make `balanceOf(address(this))` cross the threshold by simply sending DOGGO to the contract** — the token trusts a public, attacker-writable balance as the signal to dump a fixed size, and the attacker can bracket that dump with their own trades.

Attack (Ethereum mainnet, block **20,794,802**, **~Sep 20, 2024**, tx `0x9e074d70e4f9022cba33c1417a6f6338d8248b67d6141c9a32913ca567d0efca`; attacker EOA `0x7248939f65bdd23Aab9eaaB1bc4A4F909567486e`, contract `0xBdb0bc0941BA81672593Cd8B3F9281789F2754D1`; flash source Uniswap V3 DOGGO/WETH pool `0xeA5A12A857E8302D70fcb1123D5F8f57EF7B7d0B`, loan 7.5432e18 DOGGO):
1. **sells** part of the borrowed DOGGO into the V2 pair (`0x7EB6D3466600b4857eb60a19e0d2115e65aa815e`) — pre-positioning;
2. **donates** `1.3523e18` DOGGO to the DOGGO contract — its balance goes from 2.8546e18 to **threshold + 2**, arming the auto-sell;
3. **sells** another `threshold` (4.2069e18) DOGGO — this sell triggers the contract's own **4.2069e18 dump** into the same pool, crashing DOGGO from ~6.53 → ~2.98 WETH/DOGGO; the attacker's tokens settle *after* at the depressed price;
4. **buys back** `7.6187e18` DOGGO at the cheap price to repay; total received **+26.1493 WETH**, leftover **+2.8244 WETH**, net **+2.7177 ETH (~$7K)** after a small builder tip.

**Loss: ~$7K (2.7177 ETH).** Bug class: **attacker-controllable, fixed-size tax auto-sell into the sole pool → self-sandwich / price manipulation**.

| Field | Value |
|---|---|
| Date | ~Sep 20, 2024 (block **20,794,802**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | DOGGO `0x240Cd7b53d364a208eD41f8cEd4965D11F571B7a` (v0.8.25) |
| Victim pool | DOGGO/WETH V2 pair `0x7EB6D3466600b4857eb60a19e0d2115e65aa815e` |
| Flash source | V3 DOGGO/WETH pool `0xeA5A12A857E8302D70fcb1123D5F8f57EF7B7d0B` |
| Attacker | EOA `0x7248939f…486e` / contract `0xBdb0bc09…54D1` |
| Attack tx | `0x9e074d70e4f9022cba33c1417a6f6338d8248b67d6141c9a32913ca567d0efca` |
| Loss | **+2.7177 ETH (~$7K)** |
| Bug class | Forced tax auto-sell self-sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DOGGO_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DOGGO_exp" (rewrite)

Donate to push self-balance over threshold → selling triggers contract's 4.2069e18 dump → buy back cheap.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-DOGGO_exp` forks Ethereum at block **20,794,802**:

- PoC: flash 7.5432e18 DOGGO; received +26.1493 WETH, leftover +2.8244; net **+2.7177 ETH** (tx `0x9e074d70…efca`).
- Registry notes: classes `vuln/defi/sandwich-attack · vuln/oracle/spot-price`.
