# 2023-06 — SellToken `miner`: `sendMiner()` computes the daily SELLC reward from the **live SELLC/USDT spot via `getAmountsOut`** and pays it out of its own ~13.99M SELLC stockpile — flash 600 WBNB to stuff the pool so `daybnb` quotes 1,453,067 SELLC, claim it, unwind, dump for 723.3 WBNB: +123.30 WBNB

**Incident summary:** **`miner`** (`0x84Be9475051a08ee5364fBA44De7FE83a5eCC4f1`, Solidity v0.8.19, optimizer off) is a deposit-and-mine contract paired with the **SELLC** token (v0.8.16): users `setBNB` a deposit, then once per day claim a SELLC reward via **`sendMiner()`** (lines 308-329). The reward count is computed **live, from the spot price of the SELLC/USDT PancakeSwap pool** (`0x9523B023E1D2C490c65D26fad3691b024d0305D7`) through the router's **`getAmountsOut`** (`getbnb`, lines 477-494), and paid **in SELLC from the miner contract's own balance** (~13.99M SELLC). Nothing prevents the caller from inflating that pool inside the same transaction right before calling `sendMiner()`.

Attack (BSC, block **29,005,754**, June 2023, tx `0xe968e648b2353cea06fc3da39714fb964b9354a1ee05750a3c5cc118da23444b`; DODO DPP `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` flash 600 WBNB; attacker EOA `0x0060129430df7ea188be3d8818404a2d40896089`, contract `0x2cc392c0207d080aec0befe5272659d3bb8a7052`):
1. **registers** with a trivial 0.01 BNB `setBNB` deposit (`daybnb = 1e14`);
2. **waits one day** (`warp`) so the daily gate `block.timestamp > time + DAYSTIME` passes;
3. **flash-borrows 600 WBNB** and **stuffs the SELLC/USDT pool** via `addLiquidity`, making SELLC look extremely cheap (pool ≈192.8 USDT / 1.453M SELLC);
4. **calls `sendMiner()`** — `getbnb(SELLC, USDT, daybnb)` now reports `1e14` BNB-worth buys **1,453,067 SELLC**; the contract transfers 1.453M SELLC to the attacker;
5. **unwinds**: removes liquidity, dumps all ≈4.44M SELLC into the deep SELLC/WBNB pool `0x358EfC59…51b6` for **723.3 WBNB**, repays 600 WBNB, keeps **+123.296 WBNB** (~$30–35K).

**Loss: ~123.30 WBNB (~$30–35K).** Bug class: **spot-price (AMM `getAmountsOut`) reward oracle manipulated via flash-loaned liquidity**.

| Field | Value |
|---|---|
| Date | June 2023 (fork block **29,005,754**) |
| Chain / block | BSC |
| Vulnerable contract | `miner` `0x84Be9475051a08ee5364fBA44De7FE83a5eCC4f1` (v0.8.19) — `sendMiner` |
| Victim asset | miner's ~13.99M SELLC + SELLC/WBNB pool liquidity |
| Manipulated pool | SELLC/USDT `0x9523B023E1D2C490c65D26fad3691b024d0305D7`; dump pool SELLC/WBNB `0x358EfC59…51b6` |
| Flash source | DODO DPP `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` (600 WBNB) |
| Attacker | EOA `0x00601294…6089` / contract `0x2cc392c0…7052` |
| Attack tx | `0xe968e648b2353cea06fc3da39714fb964b9354a1ee05750a3c5cc118da23444b` |
| Loss | **+123.296 WBNB** |
| Bug class | `getAmountsOut` spot reward oracle manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SELLC03_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SELLC03_exp" (rewrite)

`sendMiner` prices `daybnb` via `getAmountsOut` on SELLC/USDT. Flash 600 WBNB → `addLiquidity` stuffs pool → claim 1.453M SELLC → unwind → dump 4.44M SELLC for 723.3 WBNB → **+123.296 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-SELLC03_exp` forks BSC at block **29,005,754**:

- PoC: 0.01 BNB deposit + warp → 600 WBNB flash → pool stuffing → `sendMiner` → **+123.296 WBNB** (tx `0xe968e648…444b`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/reward-calculation · vuln/governance/flash-loan-attack`.
