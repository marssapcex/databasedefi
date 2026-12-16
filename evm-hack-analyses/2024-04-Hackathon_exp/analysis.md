# 2024-04 — Hackathon token (BSC): `_transfer` uses **two independent `if`s instead of `if/else`** for the BUY and SELL branches — when `sender == recipient == pair` both run and the pair is credited **twice** for one debit; `skim(pair)` makes exactly that self-transfer, minting ≈ `amount` free into the pair: 10 iterations, 20,910.97 BUSD

**Incident summary:** The **`Hackathon`** BEP20 (`0x11cee747Faaf0C0801075253ac28aB503C888888`, BSC, Solidity **v0.5.16**, opt 200) is a fee-on-transfer token with a `pair[]` registry (Hackathon.sol:374) marking AMM pairs so buys/sells are taxed (buy/sell/transfer fees in bps; sell fee 5% to `dead`, 370-372). Its `_transfer` splits behaviour into a **BUY** branch and a **SELL** branch, but uses **two independent `if` statements instead of `if / else`** (583-605): `if (pair[sender]) { … _balances[recipient] += amount; } if (pair[recipient]) { … _balances[recipient] += amount; }`. When a single transfer has **`sender == recipient == the pair`** (both flags true), **both** branches run and the pair's balance is credited **twice** while debited only once — each such transfer **mints ≈ one `amount` of Hackathon out of thin air into the pair's own balance**. PancakePair's `skim(to)` (PancakePair.sol:483-488) does exactly that kind of self-transfer: `token.transfer(to, balanceOf(pair) - reserve0)` — calling **`skim(pair)`** makes the pair transfer to *itself* and inflates its Hackathon balance.

Attack (BSC, block **37,854,043**, **Apr 2024**, tx `0xea181f730886ece947e255ab508f5af1d0f569fee3368b651d5dbb28549087b5`; Hackathon/BUSD pair `0xd46f4a4B57D8EC355fe83F9AE75d4cC04DE371ED`; DODO DPP `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` 0-fee flash; credit @EXVULSEC):
1. flash-borrows 200,000 BUSD from DODO DPP;
2. performs `skim(pair)` self-transfers so the token double-credits the pair's Hackathon balance;
3. swaps the phantom Hackathon for the BUSD side, over **10 iterations**;
4. net **+20,910.97 BUSD (~$20,911)**.

**Loss: ~$20,911.** Bug class: **token accounting bug — non-mutually-exclusive `if` branches in `_transfer` mint balance when `sender == recipient` is an AMM pair**.

| Field | Value |
|---|---|
| Date | Apr 2024 (block **37,854,043**) |
| Chain / block | BSC |
| Vulnerable contract | `Hackathon` `0x11cee747Faaf0C0801075253ac28aB503C888888` (v0.5.16) |
| Victim pool | Hackathon/BUSD pair `0xd46f4a4B57D8EC355fe83F9AE75d4cC04DE371ED` |
| Flash source | DODO DPP `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` |
| Attack tx | `0xea181f730886ece947e255ab508f5af1d0f569fee3368b651d5dbb28549087b5` |
| Loss | **+20,910.97 BUSD** |
| Bug class | Double-credit on pair self-transfer |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Hackathon_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (@EXVULSEC)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Hackathon_exp" (rewrite)

DODO flash → `skim(pair)` self-transfer double-credits pair → swap ×10 → **+20,910.97 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-Hackathon_exp` forks BSC at block **37,854,043**:

- PoC: flash 200,000 BUSD; 10 iterations; net **+20,910.97 BUSD** (tx `0xea181f73…87b5`).
- Registry notes: classes `vuln/logic/state-update · vuln/defi/slippage`.
