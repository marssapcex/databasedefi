# 2022-09 — NewFreeDAO (NFD): the reward function pays ~8.32% of whatever NFD you *currently* hold and a fresh contract always passes the "collection time" check — 6.31M NFD compounds to 343.3M and drains 4,481 BNB

**Incident summary:** The **New Free DAO** reward contract `0x8B068E22E9a4A9bcA3C321e0ec428AbF32691D1E` (unverified, decompiled) on BSC pays out **NFD** (`0x38C63A5D3f206314107A7a9FE8cBBa29D629D4F9`, v0.8.7, optimizer off, an 8% fee-on-transfer reflection token) proportional to the **caller's current NFD balance**, gated only by a "collection time" check keyed on a **per-caller, never-meaningfully-initialised timestamp** `owner_d[caller]`. The reward function selector **`0x6811e3b9`** is **public, has no access control, and never verifies that the caller staked, locked or held the NFD for any period of time** — it reads `balanceOf(caller)` right now and pays **≈8.32%** of it. Because a brand-new contract starts with `owner_d[caller] == 0`, the function sets it to the ancient base timestamp `stor_6`, making `block.timestamp − owner_d` enormous and the check trivially pass.

Attack (CertiK, Numen, DeFiHackLabs):
1. **flash-borrow 250 WBNB** (DODO DVM `0xD534fAE679f7F02364D177E9D44F1D15963c0Dd7`), swap WBNB→USDT→**6,313,508.97 NFD**;
2. run a **50-iteration loop**: deploy a *fresh* `Exploit` contract each time, move the entire NFD balance into it, call the reward function once (collecting ≈8.32% of the moved balance in freshly paid NFD), sweep everything back;
3. balance **compounds**: `6.31M × 1.0832^50 ≈ 343.32M NFD` — a **54.38× inflation**, all out of the reward contract's NFD reserve;
4. dump 343.32M NFD back through NFD/USDT (`0x26C0623847637095655B2868C3182B2285bDAeAf`) → WBNB (`0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`), repay 250 WBNB, **+2,952.97 WBNB net on Tx1** — three such txs: **4,481 WBNB total, ≈$1.25M**.

Attacker: EOA `0x22c9736d4fc73a8fa0eb436d2ce919f5849d6fd2`, contract `0xa35ef9fa2f5e0527cb9fbb6f9d3a24cfed948863`; Tx1 `0x1fea385acf7ff046d928d4041db017e1d7ead66727ce7aacb3296b9d485d4a26` (block **21,140,434**, 2022-09-08). Reported by CertiK: "6,838,792 NFD dumped… price plummeted over 99%… 2,481 BNB remains in the attacker's wallet after 2,000 BNB was converted to 556,556 USDT". **Loss: ~$1.25M (4,481 BNB; Tx1 reproduced = +2,952.97 BNB net).** Bug class: **broken reward accounting — stateless, externally-resettable per-caller cost basis enabling unbounded reward farming with flash-loaned principal**.

| Field | Value |
|---|---|
| Date | 2022-09-08 (block **21,140,434**) |
| Chain / block | BSC |
| Vulnerable contract | NewFreeDAO reward contract `0x8B068E22E9a4A9bcA3C321e0ec428AbF32691D1E` (unverified; decompiled) — selector `0x6811e3b9` pays ≈8.32% of current NFD balance |
| Reward asset | NFD `0x38C63A5D3f206314107A7a9FE8cBBa29D629D4F9` (v0.8.7, optimizer off, 8% fee/reflection) |
| Cash-out pool / bridge | NFD/USDT pair `0x26C0623847637095655B2868C3182B2285bDAeAf`; WBNB/USDT pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` |
| Flash-loan source | DODO DVM `0xD534fAE679f7F02364D177E9D44F1D15963c0Dd7` |
| Attacker | EOA `0x22c9736d4fc73a8fa0eb436d2ce919f5849d6fd2`; contract `0xa35ef9fa2f5e0527cb9fbb6f9d3a24cfed948863` |
| Attack tx (Tx1) | `0x1fea385acf7ff046d928d4041db017e1d7ead66727ce7aacb3296b9d485d4a26` (−2,952.97 BNB) |
| Loss | **~$1.25M / 4,481 BNB** across 3 txs (Tx1 +2,952.97 BNB net) |
| Bug class | Broken reward accounting — stateless, externally-resettable per-caller cost basis enabling unbounded reward farming |

## Sources (analysis articles)

1. **CertiK** — *New Free Dao Incident Analysis* — <https://www.certik.com/blog/new-free-dao-incident-analysis>
2. **Numen Cyber** — *New Free DAO Attack Analysis* — <https://www.numencyber.com/new-free-dao-attack-analysis/>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. CertiK — "New Free Dao Incident Analysis" (rewrite)

On Sep-08-2022 02:09:25 AM UTC, CertiK's Skynet detected a flash-loan attack in progress on BSC. **New Free Dao ($NFD)** experienced a flash-loan exploit for a potential profit of **~$1.25M (4,481 BNB)**. 2,481 BNB remained as BNB in the attacker's wallet after they converted 2,000 BNB to 556,556 USDT. The token's price **plummeted over 99%** after the attacker dumped a total of **6,838,792 NFD**.

1. The attacker deployed a malicious contract and, in the same tx, made itself a **member** of the contract.
2. The attacker initiated the first of three flash loans, borrowing **250 WBNB** and swapping it for **6,313,508 NFD**.
3. They sent these tokens to an **unverified NFD contract**; that contract **erroneously released 525,283 NFD**.
4. By the end, the attacker had taken **343,323,371 NFD**, for a profit of **4,481 WBNB** after repaying the initial 250 WBNB loan.
5. They swapped 2,000 WBNB for **556,556.72 USDT** in two transactions; the wallet still holds 2,481 WBNB.

The vulnerability lies in the **unverified rewarding contract** deployed by the NFD project: the root cause is the function **`0x6811e3b9`**. (CertiK also noted the attacker was behind another flash-loan exploit on **N3DR**, ~$297,000.)

---

## 2. Numen Cyber — "New Free DAO Attack Analysis" (rewrite)

A. The hacker calls `addMember` in the attack contract after deploying it. B. Borrow **250 WBNB** from a flash-loan platform, swap to USDT on PancakeSwap, convert to **6,313,508 NFD**, and transfer them to a newly created contract (`0x9f49375d30dd556776c14e95fb2502ac7e09a281`). They call **`0xe2f9d09c`** in that contract, which makes external calls, then call **`0x6811e3b9`** in the reward contract (`0x8b068e22e9a4a9bca3c321e0ec428abf32691d1e`), and the reward contract transfers **525,283 NFD** to `0x9f49…a281`. C. The hacker moves all NFD into the initial attack contract `0xa35ef9fa2f5e0527cb9fbb6f9d3a24cfed948863` and **keeps creating new contracts**, transferring all NFD and calling the reward function — the balance grew to **7,407,780 NFD** by the second cycle. D. In a single tx the hacker gained **2,952 WBNB**; the hackers executed similar txs **3 times**, total profit **4,481 WBNB ≈ $1.25M**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-NewFreeDAO_exp` forks BSC at block **21,140,434**:

- The PoC calls the reward selector `0x6811e3b9` from a **fresh contract** per iteration (50 iterations): `owner_d[caller] == 0` → set to `stor_6`, so `block.timestamp − owner_d` passes; each call pays ≈**8.32%** of the moved balance out of the NFD reserve: `6.31M × 1.0832^50 ≈ 343.32M NFD`; selling through NFD/USDT→WBNB repays the 250 WBNB DODO flash loan and nets **2,952.97 BNB** on Tx1 (`0x1fea385a…4a26`).
- Live: attacker `0x22c9…6fd2` / `0xa35e…8863`; 4,481 BNB total = ~$1.25M; NFD −99%.
- Registry notes: DODO DVM v0.6.9 (optimizer 200), NFD token v0.8.7 optimizer off; bug class "broken reward accounting — stateless, externally-resettable per-caller cost basis enabling unbounded reward farming with borrowed (flash-loaned) principal".
