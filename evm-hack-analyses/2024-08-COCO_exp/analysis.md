# 2024-08 — COCO COIN (BSC): not a code bug — a victim EOA had granted an **unlimited USDT allowance** (`1.157e77`) to the attacker's contract, which `transferFrom`s the USDT and washes it through the COCO/USDT pool: 280 BNB total campaign; PoC slice 2,212.64 USDT → 3,602,727 COCO

**Incident summary:** Despite the framing, there is **no exploitable code defect** in the COCO token or the PancakeSwap pair abused in this tx: the pair's k-invariant holds (`k_after ≥ k_before`), and **COCO COIN** (`0xF563E86e461dE100CfCfD8b65dAA542d3d4B0550`, BSC, Solidity v0.8.17, optimizer off) is a vanilla `ERC20Burnable` (total supply 34.2B) with a 1% fee on transfers into/out of its configured AMM `pair` (routed to a `rewardPool`), owner setters, and a public `batchTransfer` — none of them the loss vector. The COCO/USDT PancakePair `0xF31cb18759FE8356348c81268b859d2a32bf2117` held 488,281.85 USDT and 808,726,737.83 COCO (~0.000604 USDT/COCO — the market had already collapsed). The actual loss is an **abused ERC-20 allowance**: victim `0x51057dB447A6834c8FC4E9541db9c04304eF81D7`, an EOA holding **636,565 USDT**, had previously called `USDT.approve(0xb4d13acf…, type(uint256).max)` — allowance at the fork is `1.157e77` — letting the attacker's contract `transferFrom` the victim's USDT at will and wash it through the COCO/USDT pool, buying deeply-discounted COCO with someone else's money. This is the on-chain footprint of a **phishing / over-broad-approval** drain, with PancakeSwap merely the swap venue.

Attack (BSC, block **41,529,776**, **2024-08-20** 13:31:55 UTC, tx `0x7b743f0fa0ffc6542bc4132405f6c986a00187b6a8b23613ab98c8bcfe9fd875`; attacker EOA `0x0cc28b80D21eBe7b3f3320FAA059f163E98A55a2`, contracts `0xac4fde96cf96c5f776de7ec5528cde60f6e8dbea` and `0xb4d13acf8c4ef796bdc761129c31bc67130301cf`; TenArmor alert):
1. pulls the victim's USDT via the pre-existing unlimited allowance;
2. swaps it through the COCO/USDT pair into COCO;
3. reproduced slice: **2,212.64 USDT → 3,602,727 COCO**; **280 BNB** total across the campaign.

**Loss: 280 BNB campaign (PoC slice 2,212.64 USDT).** Bug class: **abused token allowance / approval phishing (off-chain trust failure) — not a reentrancy, oracle, or AMM-invariant bug**.

| Field | Value |
|---|---|
| Date | 2024-08-20 (block **41,529,776**) |
| Chain / block | BSC |
| "Vulnerable" token | COCO `0xF563E86e461dE100CfCfD8b65dAA542d3d4B0550` (v0.8.17) |
| AMM pool | COCO/USDT pair `0xF31cb18759FE8356348c81268b859d2a32bf2117` |
| Victim | `0x51057dB447A6834c8FC4E9541db9c04304eF81D7` (636,565 USDT, max approval) |
| Attacker | EOA `0x0cc28b80…55a2` / contracts `0xac4fde96…dbea`, `0xb4d13acf…01cf` |
| Attack tx | `0x7b743f0fa0ffc6542bc4132405f6c986a00187b6a8b23613ab98c8bcfe9fd875` |
| Loss | **280 BNB campaign; 2,212.64 USDT slice** |
| Bug class | Abused allowance / approval phishing |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *COCO_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "COCO_exp" (rewrite)

Victim's max USDT approval → attacker `transferFrom` → swap through COCO/USDT pair → COCO; no protocol bug.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-COCO_exp` forks BSC at block **41,529,776**:

- PoC: 2,212.64 USDT → 3,602,727 COCO; allowance `1.157e77` (tx `0x7b743f0f…d875`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/missing-validation`.
