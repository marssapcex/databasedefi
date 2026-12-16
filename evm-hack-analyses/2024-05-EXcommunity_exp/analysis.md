# 2024-05 — EXcommunity (BSC): `EXgirl._update` measures a "buy" as **`balanceOf(pair) − reserve0`** and **accumulates it forever** — anyone can donate BUSDT to the pair (stale reserve) or do a **zero-value `transferFrom(pair, attacker, 0)`** to credit the full reserve drift; `purchasedAmount` then drives an uncapped dump through `_distribute()` and inflates EXboy's self-priced reserve: +32.885 BNB

**Incident summary:** The **EXcommunity** project ships two coupled tokens sharing one `TokenDistributor` proxy (`0x012F69cE7CDc6cFa72eF99bF3C4fbC0658c8F321`, impl `0xB1afBEF9…c8b4` — unverified): **`EXgirl`** (`0xb1de93DAe1CDdF429eEc9DB30b78759d17495758`, Solidity v0.8.22, optimizer 200) is an OpenZeppelin ERC20 paired with BUSDT on Pancake V2 (`0x74f5FE81F67FA30A679d3547f7F9B97a2dd46BA5`, token0 = BUSDT); **`EXboy`** (`0xdf4895…`) is an EERC314-style token holding BNB and its own tokens internally, priced purely from `getReserves()`. `EXgirl`'s overridden `_update` (contracts_EXgirl.sol:145-216) measures how much BUSDT entered on a buy as **`purchaseAmount = balanceOf(pair) − reserve0`** and does **`purchasedAmount += purchaseAmount`** — accumulating forever (lines 198-201). Three properties combine: (1) `balanceOf(pair) − reserve0` is **attacker-controlled** (donate BUSDT to the pair without `sync()`, reserve stays stale, drift is huge); (2) the "buy" branch fires on **any** pair-side transfer including **zero-value ones** (`transferFrom(pair, attacker, 0)` enters `from == pair && !isRemoveLiquidity()` and credits the full drift); (3) `purchasedAmount` later drives an **uncapped market dump** — an ordinary transfer hits `_distribute()`, which sells `purchasedAmount × rebalanceRatio (30%)` worth of EXgirl and routes proceeds via `distributeA`/`distributeB`, inflating the EXboy internal reserve that EXboy prices off its own `balanceOf(this)`.

Attack (BSC, block **39,123,756**, ~**May 28, 2024**, tx `0x5446bf2b57749abdab01813a50ce36246177f3437599f3a56bc1554f596b2c3a`; flash 400,000 BUSDT from Pancake V3 BUSDT pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`, fee 200 BUSDT):
1. flash-borrows 400,000 BUSDT;
2. inflates `purchasedAmount` via a zero-value `transferFrom(pair, …)` / pair donation so the drift is fully credited;
3. triggers `_distribute()` — sells 30% of the phantom `purchasedAmount` worth of EXgirl and routes proceeds, inflating EXboy's internal reserve;
4. buys cheap EXboy and sells it for **63.3 BNB**, repays the 400,000 BUSDT flash;
5. net **+32.885 BNB (~$18–20K)**.

**Loss: ~32.885 BNB.** Bug class: **business-logic flaw — corruptible internal accounting (`purchasedAmount`) driven by externally-manipulable pool balance, plus unguarded zero-value transfer accounting**.

| Field | Value |
|---|---|
| Date | ~May 28, 2024 (block **39,123,756**) |
| Chain / block | BSC |
| Vulnerable contract | `EXgirl` `0xb1de93DAe1CDdF429eEc9DB30b78759d17495758` (v0.8.22) |
| Victim pool | EXgirl/BUSDT pair `0x74f5FE81F67FA30A679d3547f7F9B97a2dd46BA5` |
| Flash source | Pancake V3 BUSDT pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050` |
| Attack tx | `0x5446bf2b57749abdab01813a50ce36246177f3437599f3a56bc1554f596b2c3a` |
| Loss | **+32.885 BNB** |
| Bug class | Uncapped `purchasedAmount` accounting |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *EXcommunity_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EXcommunity_exp" (rewrite)

`balance − reserve` drift + zero-value `transferFrom(pair)` inflates `purchasedAmount` → `_distribute()` dump → EXboy reserve inflated → **+32.885 BNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-EXcommunity_exp` forks BSC at block **39,123,756**:

- PoC: flash 400,000 BUSDT (fee 200); EXboy sold for 63.3 BNB; net **+32.885 BNB** (tx `0x5446bf2b…2c3a`).
- Registry notes: classes `vuln/logic/state-update · vuln/defi/slippage`.
