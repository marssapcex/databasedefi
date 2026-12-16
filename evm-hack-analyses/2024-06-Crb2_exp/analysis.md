# 2024-06 — CRB2 (BSC): the 5% transfer fee parks in the token contract, and **sending tokens to the token contract address** triggers `sellToken()`, which liquidates its entire CRB balance into the pool and **forwards 95% of the USDT to the caller** — churn ~70 wash trades to pile up fees, then self-`sellToken` repeatedly to farm your own fees back: +15,125.83 USDT

**Incident summary:** **`CRB2`** (`0xee6De822159765daf0Fd72d71529d7ab026ec2f2`, ticker ATOKEN, BSC, Solidity v0.8.18, optimizer 1) is a heavily-modified fee-on-transfer "reflection" token pegged to a CRB2/USDT Pancake V2 pair (`0x03b051dF794b36E1767cD083fFfDEbbF573eCDA6`, reserve0 48,246.81 USDT; totalSupply 1e30 wei). Two design choices combine: (1) the **5% transfer fee is parked in the token contract itself** (ATOKEN.sol:1131/1141), and a **permissionless path — sending tokens to the token contract address — triggers `sellToken()`** (1086-1089), which liquidates the contract's *entire* accumulated CRB into the pool for USDT and **forwards 95% of that USDT to the address it was called for** (`_sellToken`, 996-1016); (2) the contract repeatedly moves CRB into/out of the pair and calls `sync()` itself (`destroyPoolToken` 1057-1067, `_swapAndLiquify` 1231-1237, `swapTokensForUsdt2user` 1307-1318), so reserves are continuously skewed in a direction the attacker controls.

Attack (BSC, block **39,651,175**, **2024-06-16**, flash 50,000 USDT from Pancake V3 USDT/WBTC pool `0x46Cf1cF8c69595804ba91dFdd8d6b960c9B0a7C4`, 0.05% fee):
1. flash-borrows **50,000 USDT**;
2. churns **~70 wash buy/sell round-trips** through the pool to pile CRB fees into the token contract;
3. **farms its own fees back out** by repeatedly calling `crb_token.transfer(crb_token, dust)` (the self-`sellToken` path) — each call swaps the contract's accumulated CRB to USDT and pays 95% to the attacker EOA;
4. repays the flash (50,025 USDT): attacker USDT 0 → **15,125.83**, net **+15,125.83 USDT (~$15.1K)**.

**Loss: ≈15,125.83 USDT.** Bug class: **fee-on-transfer reflection accounting flaw — accumulated "fee" tokens drained to the seller + uncompensated pool reserve manipulation (`super._transfer(pair, …)` / `_burn(pair)` + `sync()`)**.

| Field | Value |
|---|---|
| Date | 2024-06-16 (block **39,651,175**) |
| Chain / block | BSC |
| Vulnerable contract | `CRB2` `0xee6De822159765daf0Fd72d71529d7ab026ec2f2` (v0.8.18) |
| Victim pool | CRB2/USDT pair `0x03b051dF794b36E1767cD083fFfDEbbF573eCDA6` |
| Flash source | Pancake V3 USDT/WBTC `0x46Cf1cF8c69595804ba91dFdd8d6b960c9B0a7C4` |
| Attack tx | (see registry) |
| Loss | **+15,125.83 USDT** |
| Bug class | Self-`sellToken` fee drain |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Crb2_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Crb2_exp" (rewrite)

Flash 50K USDT → 70 wash trades build fees → repeat `transfer(token, dust)` self-`sellToken` pays 95% out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-Crb2_exp` forks BSC at block **39,651,175**:

- PoC: flash 50,000 USDT (fee 25); attacker 0 → **15,125.83 USDT**.
- Registry notes: classes `vuln/logic/fee-calculation · vuln/oracle/price-manipulation`.
