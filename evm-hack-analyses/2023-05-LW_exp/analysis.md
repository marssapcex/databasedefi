# 2023-05 — LW (GGGTOKEN): `getTokenPrice()` reads the PancakeSwap spot ratio — flash 1,000,000 USDT spikes it ~118×, each dust sell bumps `thanPrice` and each `receive()` pokes the contract's own treasury to spend 3,000 USDT buying back LW into the LP (≈93 iterations empties ~175,239 USDT), then selling the accumulated LW extracts 83,476.06 USDT

**Incident summary:** **`LW`** (deployed as `GGGTOKEN` `0x7B8C378df8650373d82CeB1085a18FE34031784F`, Solidity v0.8.6, optimizer 200 runs) is a fee-on-transfer token with a homemade "price-defense" mechanism. It reads the **instantaneous PancakeSwap pool ratio** as its price via `getTokenPrice()` — `USDT.balanceOf(pair) * 1e18 / LW.balanceOf(pair)`. When someone sells a "large enough" amount (`price > 2500e18`) it bumps a counter `thanPrice`; every time the token's `receive()` fallback is poked while `thanPrice > 0`, the contract **spends 3,000 USDT out of its own market/treasury wallet** (`_marketAddr` `0xae2f168900D5bb38171B01c2323069E5FD6b57B9`, holding ~175,239 USDT) to "buy back & burn" LW — swapping that USDT into the LW/USDT pair (`0x6D2D124acFe01c2D2aDb438E37561a0269C6eaBB`) for LW sent to `0xdead`.

Attack (BSC, block **28,133,285**, 12 May 2023, txs `0xb846f3aeb9b3027fe138b23bbf41901c155bd6d4b24f08d6b83bd37a975e4e4a` and `0x96b34dc3…ba2b3713`; attacker EOA `0x4404de29913e0fd055190e680771a016777973e5`, contract `0xa4fbc2c95ac4240277313bf3f810c54309dfcd6c`; flash-swap 1,000,000 USDT from USDT-side pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`):
1. **dumps 1,000,000 USDT into the LP** so `getTokenPrice()` spikes ~118×;
2. loops ~93 times: each iteration nudges `thanPrice` up by selling a dust amount of LW (USD value inflated by the manipulated price), and pokes `receive()` so the token **drains 3,000 USDT of treasury into the LP** while burning LW out of it;
3. treasury empty and LP's USDT reserve pumped with treasury money, the attacker **sells the ~3.03M LW** accumulated back into the LP, extracting **1,085,983 USDT**;
4. repays the 1,002,507 USDT flash loan, keeps **+83,476.06 USDT**.

**Loss: ~$50K live across two txs; this single-tx PoC nets 83,476.06 USDT.** Bug class: **manipulable spot-price oracle (`getTokenPrice`) driving a "buyback/burn" loop; reserve-vs-balance accounting abuse**.

| Field | Value |
|---|---|
| Date | 2023-05-12 (fork block **28,133,285**) |
| Chain / block | BSC |
| Vulnerable contract | `LW`/`GGGTOKEN` `0x7B8C378df8650373d82CeB1085a18FE34031784F` (v0.8.6, opt 200) |
| Victim pool | LW/USDT pair `0x6D2D124acFe01c2D2aDb438E37561a0269C6eaBB` |
| Treasury drained | `_marketAddr` `0xae2f168900D5bb38171B01c2323069E5FD6b57B9` (~175,239 USDT) |
| Flash source | USDT pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` (1M USDT) |
| Attack tx | `0xb846f3aeb9b3027fe138b23bbf41901c155bd6d4b24f08d6b83bd37a975e4e4a` (also `0x96b34dc3…ba2b3713`) |
| Loss | **+83,476.06 USDT (PoC); ~$50K live** |
| Bug class | Spot-price oracle manipulation → protocol self-buyback drain |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LW_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LW_exp" (rewrite)

`getTokenPrice()` = pool balances ratio; dump 1M USDT → price ~118× → dust sells bump `thanPrice` → `receive()` drains 3,000 USDT/iteration from treasury into the LP (~93×) → sell ~3.03M LW for 1,085,983 USDT → repay 1,002,507 → **+83,476.06 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-LW_exp` forks BSC at block **28,133,285**:

- PoC: 1,000,000 USDT flash-swap → price spike → 93× treasury buyback → sell → **+83,476.06 USDT** (tx `0xb846f3ae…4e4a`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
