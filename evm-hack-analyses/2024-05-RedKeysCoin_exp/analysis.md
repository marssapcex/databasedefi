# 2024-05 — RedKeys Game (BSC): `randomNumber()` derives its seed **entirely from on-chain values known or controllable at call time** — `counter`, `block.timestamp`, `block.prevrandao`, `block.coinbase`, `block.gaslimit`, `msg.sender`, `block.number`, no oracle/commit-reveal/VRF — a contract re-executes the same formula and bets the exact result: 50 wins, +10,000,000 REDKEYS (~$12K)

**Incident summary:** **`RedKeysGame`** (`0x71e3056aa4985de9f5441f079E6C74454A3C95f0`, BSC, Solidity v0.8.19, optimizer 1 run) is a player-vs-house coin-flip casino for **`REDKEYS`** (`0x00e62b6CCf1fe3e5E01CE07F6232d7F378518b6b`, 4 decimals). Players call `playGame(choice, ratio, amount)` (RedKeysGame.sol:165-208); if `choice` matches the game's "random" `_betResult`, they get `amount * benefit` (ratio 2 → benefit 3, a 3× payout; payout table set in constructor via `setRatio(2,3)`, `setRatio(3,5)`, … 130-143; bet bounds `amount ∈ [10^5, 10^9]`, 101-102). The "random" value comes from **`randomNumber()`** (210-229), whose seed is derived **entirely from on-chain values known (or controllable) at call time** — `counter`, `block.timestamp`, `block.prevrandao`, `block.coinbase`, `block.gaslimit`, `msg.sender`, `block.number`. No oracle, no commit-reveal, no VRF. A contract calling `playGame` in the **same transaction** re-executes the identical seed formula in its own bytecode to compute `_betResult` *before* betting and passes that exact value as `choice` — a casino where the attacker wins 100% of the time.

Attack (BSC, block **39,079,951**, **May 27, 2024**, tx `0x8d5fb97b35b830f8addcf31c8e0c6135f15bbc2163d891a3701ada0ad654d427`; attacker EOA `0x36a6135672035507b772279d99a9f7445f2d1601`, contract `0x471038827c05c87c23e9dba5331c753337fd918b`):
1. computes the next `randomNumber()` result locally;
2. after 50 winning bets, turns a 1e9-raw (100,000 REDKEYS) bankroll into 1.01e11 raw (10,100,000 REDKEYS);
3. net **+10,000,000 REDKEYS (~$12K)** extracted from the house bankroll.

**Loss: ~$12K (10,000,000 REDKEYS).** Bug class: **weak / predictable PRNG (insecure on-chain randomness)**.

| Field | Value |
|---|---|
| Date | May 27, 2024 (block **39,079,951**) |
| Chain / block | BSC |
| Vulnerable contract | `RedKeysGame` `0x71e3056aa4985de9f5441f079E6C74454A3C95f0` (v0.8.19) |
| Game token | `REDKEYS` `0x00e62b6CCf1fe3e5E01CE07F6232d7F378518b6b` |
| Attacker | EOA `0x36a61356…1601` / contract `0x47103882…918b` |
| Attack tx | `0x8d5fb97b35b830f8addcf31c8e0c6135f15bbc2163d891a3701ada0ad654d427` |
| Loss | **+10,000,000 REDKEYS** |
| Bug class | Predictable PRNG |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RedKeysCoin_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RedKeysCoin_exp" (rewrite)

Recompute `randomNumber()` from block fields → bet the exact result → 50 wins last.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-RedKeysCoin_exp` forks BSC at block **39,079,951**:

- PoC: 1e9 → 1.01e11 raw; net **+10,000,000 REDKEYS** (tx `0x8d5fb97b…d427`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/oracle/spot-price`.
