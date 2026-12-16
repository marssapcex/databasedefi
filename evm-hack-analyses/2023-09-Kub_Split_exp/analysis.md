# 2023-09 — Split (Kub): `_beforeTokenTransfer` calls `setSplit()`, which when `getTokenPrice()` > 100 ether **doubles** `_totalSupply` and each touched `_balances` — `getTokenPrice()` is read from an attacker-feedable LP — force the price, then zero-value self-transfers double the balance held in the pairs, `skim()` it and route to BUSDT/KUB: 22,049.48 BUSDT + 126.38 KUB

**Incident summary:** **`Split`** (`0xc98E183D2e975F0567115CB13AF893F0E3c0d0bD`, Solidity v0.8.4) is a reflection-style deflationary token. On **every** transfer its `_beforeTokenTransfer` hook calls **`setSplit()`** (Split.sol:1231-1237). When the internal reading `getTokenPrice()` exceeds **`100 ether`**, `setSplit()` bumps a counter `split` and invokes rebase routines that literally **double numbers in storage**: `_total(split)` doubles `_totalSupply` (731-741) and `_balance(to, split)` doubles each touched account's `_balances[to]` (742-752). `getTokenPrice()` is computed live from the spot reserves of a pool the attacker controls (`KUB.balanceOf(fistLP)` and `Split.balanceOf(fistLP)`, 1238-1246) — force-feeding the pool until the reading clears 100 ether, then zero-value self-transfers, doubles the attacker's Split balance held in AMM pairs. A `balanceOf` override returns a floor of `_initialBalance = 1` for any account whose real balance is zero (1212-1216).

Attack (BSC, fork at block **32,021,099** (`32,021,100 − 1`), ~**22 Sep 2023**, tx `0x2b0877b5495065e90d956e44ffde6aaee5e0fcf99dd3c86f5ff53e33774ea52d`; attacker EOA `0x7Ccf451D3c48C8bb747f42F29A0CdE4209FF863e`, contract `0xa7fe9c5d4b87b0d03e9bb99f4b4e76785de26b5d`; pools BUSDT/Split `0xe4D038…155fF`, KUB/Split `0x16bF07…C570`, BUSDT/KUB `0x39aDFE…7600` & `0x1E338D…11AF`; `StakingRewards` `0x3A006dD4…AdC3` / `0x26Eea9ff…1Ab0`):
1. force-feeds the price pool until `getTokenPrice() > 100 ether`;
2. triggers `setSplit()` repeatedly with zero-value self-transfers — doubling its Split balance inside the pairs;
3. `skim()`s the pair-side doubles, routes inflated Split through a fresh attacker-owned `fakeUSDC/Split` pair and the `StakingRewards.sell()` path into BUSDT and KUB;
4. repays five DODO/DPP flash loans (~1.87M BUSDT) → **22,049.48 BUSDT + 126.38 KUB (~$22.2K)**.

**Loss: ~$22.2K (22,049.48 BUSDT + 126.38 KUB).** Bug class: **balance/supply inflation driven by an instantaneous, attacker-manipulable on-chain price "oracle"**.

| Field | Value |
|---|---|
| Date | ~Sep 22, 2023 (fork at **32,021,099**) |
| Chain / block | BSC |
| Vulnerable contract | `Split` `0xc98E183D2e975F0567115CB13AF893F0E3c0d0bD` (v0.8.4) |
| Co-conspiring | `StakingRewards` `0x3A006dD4…AdC3`, `0x26Eea9ff…1Ab0` |
| Attacker | EOA `0x7Ccf451D…863e` / contract `0xa7fe9c5d…6b5d` |
| Attack tx | `0x2b0877b5495065e90d956e44ffde6aaee5e0fcf99dd3c86f5ff53e33774ea52d` |
| Loss | **22,049.48 BUSDT + 126.38 KUB (~$22.2K)** |
| Bug class | Price-gated self-doubling rebase |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Kub_Split_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Kub_Split_exp" (rewrite)

Price > 100 ether → `setSplit()` doubles balances → panel of zero-value self-transfers → `skim()` → **22,049.48 BUSDT + 126.38 KUB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-Kub_Split_exp` forks BSC at block **32,021,099**:

- PoC: 5 DODO/DPP flash loans (~1.87M USDT); net **22,049.48 BUSDT + 126.38 KUB** (tx `0x2b0877b5…a52d`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/logic/state-update`.
