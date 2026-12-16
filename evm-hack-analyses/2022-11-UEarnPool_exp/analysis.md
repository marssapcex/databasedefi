# 2022-11 — UEarnPool: one 2.4M USDT stake propagates `teamAmount += 2,400,000` to 20 uplines, each of which then stakes a token 20,000 USDT and claims the 162,000 USDT top-tier "team reward" — 17 payouts, ~$2.24M siphoned, 16,265.90 USDT net

**Incident summary:** **`UEarnPool`** `0x02D841B976298DCd37ed6cC59f75D9Dd39A3690c` (Solidity v0.8.17, optimizer 1 run) on BSC pays a "team reward" the *first time* an address reaches each referral tier. The tier is decided purely by an address's **`teamAmount`** — the sum of stakes made by everyone below it in a 20-level referral tree — together with that address's own stake (`getUserLevel`). The top tier (`_levelConfigs[3]`) requires `teamAmount ≥ 2,400,000` and `amount ≥ 20,000`, and pays a one-time **162,000 USDT**. The flaw: **a single 2.4M USDT stake propagates `teamAmount += 2,400,000` to *every* one of its (up to 20) uplines**, but the reward is then claimable **independently by each of those uplines** with only a token 20,000 USDT stake of their own to satisfy the `amount` check. There is **no requirement that the team volume be real, distinct, or that it not have already paid out a reward to a sibling**.

Attack (BSC, block **23,120,167**, Nov 2022; bind tx `0xb83f9165952697f27b1c7f932bcece5dfa6f0d2f9f3c3be2bb325815bfd834ec`, drain tx `0x824de0989f2ce3230866cb61d588153e5312151aebb1e905ad775864885cd418`):
1. `create2`-deploys **22 identical contracts** and chains them into one referral line (`contractList[i]` invites `contractList[i-1]`);
2. flash-borrows **2,420,000 USDT** from the USDT/BUSD PancakeSwap pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` via a `swap(...)` callback;
3. in the callback, has the **deepest** contract stake **2.4M USDT** once — crediting `teamAmount += 2,400,000` to all ~20 contracts above it;
4. walks **up** the chain: each upline stakes a trivial **20,000 USDT**, calls **`claimTeamReward(self)`** and pockets **162,000 USDT** — over and over, **17 times**, draining the pool's real USDT;
5. repays the flash swap (**2,426,065.16 USDT**) and keeps ≈ **16,265.90 USDT** profit.

The entire treasury (≈**2,242,331 USDT** of other users' deposits at the fork block) was paid out as phantom "team rewards" in one transaction. **Loss: ~$2.24M of protocol USDT siphoned in-tx; attacker net profit ≈ 16,265.90 USDT after repaying the flash swap and topping up the pool.** Bug class: **sybil/self-referral reward inflation — `teamAmount` accounting decoupled from the actual stake that earns it**.

| Field | Value |
|---|---|
| Date | Nov 2022 (fork block **23,120,167**) |
| Chain / block | BSC |
| Vulnerable contract | `UEarnPool` `0x02D841B976298DCd37ed6cC59f75D9Dd39A3690c` (v0.8.17, optimizer 1 run) — `claimTeamReward()` / `_addTeamAmount` |
| Victim | UEarnPool staking contract's USDT treasury ≈ 2,242,331 USDT |
| Flash-loan source | USDT/BUSD PancakeSwap pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` |
| Asset | BSC-USD (USDT) `0x55d398326f99059fF775485246999027B3197955` |
| Attacker txs | bind `0xb83f9165952697f27b1c7f932bcece5dfa6f0d2f9f3c3be2bb325815bfd834ec`; drain `0x824de0989f2ce3230866cb61d588153e5312151aebb1e905ad775864885cd418` |
| Loss | **~$2.24M siphoned in-tx; ≈16,265.90 USDT attacker net** |
| Bug class | Sybil/self-referral reward inflation — `teamAmount` decoupled from the stake that earns it |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UEarnPool_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UEarnPool_exp" (rewrite)

`UEarnPool` pays a "team reward" the first time an address reaches each referral tier. The tier is decided purely by an address's **`teamAmount`** — the sum of stakes made by everyone below it in a 20-level referral tree — together with that address's own stake (`getUserLevel`). The top tier (`_levelConfigs[3]`) requires `teamAmount ≥ 2,400,000` and `amount ≥ 20,000`, and pays a one-time **162,000 USDT**. The flaw: a single 2.4M USDT stake propagates `teamAmount += 2,400,000` to *every* one of its (up to 20) uplines, and the reward is claimable **independently by each upline** with only a token 20,000 USDT stake of their own. There is no requirement that the team volume be real, distinct, or unpaid.

1. `create2`-deploy **22 identical contracts** chained into one referral line.
2. Flash-borrow **2,420,000 USDT** from the USDT/BUSD pair via a `swap(...)` callback.
3. The deepest contract stakes **2.4M USDT** once → `teamAmount += 2,400,000` to all ~20 contracts above it.
4. Walk up the chain: each upline stakes a trivial **20,000 USDT**, calls `claimTeamReward(self)`, pockets **162,000 USDT** — 17 times.
5. Repay the flash swap (**2,426,065.16 USDT**), keep ≈ **16,265.90 USDT**.

The entire treasury (≈2.24M USDT of other users' deposits) was paid out as phantom "team rewards" in one transaction.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-UEarnPool_exp` forks BSC at block **23,120,167**:

- PoC: 22 CREATE2 contracts chained; USDT/BUSD pair flash swap **2,420,000 USDT**; deepest stakes 2.4M → 17× `claimTeamReward()` at 162,000 USDT each → repay **2,426,065.16 USDT** → **≈16,265.90 USDT** net (bind tx `0xb83f9165…84ec`, drain tx `0x824de098…d418`).
- Registry notes: Solidity v0.8.17 optimizer 1 run; bug class "sybil/self-referral reward inflation — `teamAmount` accounting decoupled from the actual stake that earns it".
