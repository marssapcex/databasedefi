# 2024-06 — NCD (BSC): the "mining reward" mints **1.5% of the current balance per day** with no cap, snapshot or per-account ledger — register ~100 disposable helper contracts as reward-eligible, stuff the whole NCD stack into each after a day and claim: the same balance compounds ~100× and dumps into the NCD/USDT pair: 6,496.24 USDT

**Incident summary:** **`NCD`** (`0x9601313572eCd84B6B42DBC3e47bc54f8177558E`, BSC, Solidity v0.8.6, optimizer off; fixed supply 610M at deploy to five treasury wallets, NCD.sol:378-399) is a BEP20 "mining" token with buy/sell taxes (3% insurance, 3% market on sells, 3% burn; `_transfer` 549-598) and a sell throttle (`sellmaxrate = 5%` of seller's balance, once per `rewardPeriod` = 1 day; 570-578). Its built-in mining reward: any address whose `mineStartTime[addr]` is set accrues **1.5% of its own balance per day**, freshly **minted** on the next ordinary transfer (NCD.sol:533-546): `reward = _balances[_sender] * 15 / 1000 * dayss; _balances[_sender] += reward; _totalSupply += reward;`. There is **no cap, no snapshot, no requirement that the balance was held for the full period, and no per-account reward ledger** — the reward is computed off the *current* balance at claim time.

Attack (BSC, block **39,253,639**, **June 2–3, 2024**, tx `0xbfb9b3b8a0d3c589a02f06c516b5c7b7569739edd00f9836645080f2148aefc7`; attacker EOA `0xd52f125085b70f7f52bd112500a9c334b7246984`, contract `0xfad2a0642a44a68606c2295e69d383700643be68`; NCD/USDT pair `0x94Bb269518Ad17F1C10C85E600BDE481d4999bfF`):
1. buys NCD and **registers ~100 throwaway helper contracts** as reward-eligible (`mineStartTime` set via the buy path / `skim`), each with a tiny balance;
2. waits **one day** (`vm.warp(+1 days)`);
3. **stuffs the entire NCD stack into each helper, claims, pulls it back, repeats** — every call mints `1.5% × (whole stack)` into the helper and hands principal + reward back; cycling the same large balance through 100 pre-registered contracts compounds 1.5% ~100 times;
4. balance balloons from **2.286M NCD** to **10.28M NCD**;
5. dumps in many small `swapExactTokensForTokensSupportingFeeOnTransferTokens` slices (≤5% of holdings per swap to dodge `sellmaxrate`): net **+6,496.24 USDT (~$6.5K)**, total deployed 10,010.00.

**Loss: ~$6,496.** Bug class: **uncapped self-mint reward + permissionless reward eligibility (`balance × 1.5%/day` minted from thin air)**.

| Field | Value |
|---|---|
| Date | June 2–3, 2024 (block **39,253,639**) |
| Chain / block | BSC |
| Vulnerable contract | `NCD` `0x9601313572eCd84B6B42DBC3e47bc54f8177558E` (v0.8.6) |
| Victim pool | NCD/USDT pair `0x94Bb269518Ad17F1C10C85E600BDE481d4999bfF` |
| Attacker | EOA `0xd52f1250…6984` / contract `0xfad2a064…be68` |
| Attack tx | `0xbfb9b3b8a0d3c589a02f06c516b5c7b7569739edd00f9836645080f2148aefc7` |
| Loss | **+6,496.24 USDT** |
| Bug class | Uncapped `doReward` self-mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NCD_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NCD_exp" (rewrite)

~100 pre-registered helpers cycled with the full stack → 100 × 1.5% mints → dump in slices → **+6,496 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-NCD_exp` forks BSC at block **39,253,639**:

- PoC: 2.286M → 10.28M NCD; total deployed 10,010.00; net **+6,496.24 USDT** (tx `0xbfb9b3b8…efc7`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/arithmetic/overflow`.
