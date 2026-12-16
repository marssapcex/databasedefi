# 2022-11 — SheepFarm (registry entries `SheepFarm_exp` + `SheepFarm2_exp`): `register()` checks `villages[user].timestamp == 0` but never sets it, so a fresh address mints 20 free gems per call and turns 0.0005 BNB into 0.098–0.7644 BNB

**Incident summary:** **`SheepFarm`** (`0x4726010da871f4b57b5031E3EA48Bde961F122aA`, Solidity v0.8.7, optimizer 200 runs) is a BNB "play-to-earn" idle/miner game: players buy **gems** with BNB (`addGems`), spend gems to upgrade their village / sheep farm (`upgradeVillage`), accrue **wool/money** yield, and cash that money back out to BNB (`withdrawMoney`). A first-time player is seeded with **20 bonus gems** on **`register(neighbor)`** — gated only on `require(villages[user].timestamp == 0, "just new users")`, **but `register()` never sets `timestamp`**. Only `addGems` (and `syncVillage`) sets it. So before ever depositing, an attacker can call `register()` an **unlimited number of times (paid only in gas, via fresh contracts)**, every call passing the guard and crediting 20 free gems.

Attack (BSC, **15 November 2022**):
- **`SheepFarm_exp`** (block **23,088,156**, ts `1668550409`, tx `0x5735026e5de6d1968ab5baef0cc436cc0a3f4de4ab735335c5b1bd31fa60c582`, harness `0x7FA9…1496`): call `register(0x1459…acFB)` **200×** → **4,000 free gems**; deposit `5e14` wei (0.0005 BNB) via `addGems` to set `timestamp` (+1 gem); spend gems on `upgradeVillage(0/1/2)` → yield **240/hr**; `sellVillage()` → **28,800 wool** (`yield × 24 × 5`); `withdrawMoney(20000)` → `1e17` wei minus 2% fee = **0.098 BNB** out (≈**196×** return); repeatable from fresh addresses.
- **`SheepFarm2_exp`** (block **23,089,184**, tx `0x8b3e0e3ea04829f941ca24c85032c3b4aeb1f8b1b278262901c2c5847dc72f1c`, 4 throwaway contracts e.g. `0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f`): `register(neighbor)` **402×** → **8,040 gems**; +1 gem via `addGems{value: 5e14}`; `upgradeVillage(0..4)` → yield **1,300**; `sellVillage()` → **156,000 wool**; `withdrawMoney(156000)` → **0.7644 BNB** per contract; 4 contracts → **3.0556 BNB** (≈$880) drained from the game bank.

The registry carries **two entries for the same bug** (`SheepFarm_exp` — the single-tx 0.098 BNB PoC — and `SheepFarm2_exp` — the 4-contract 3.0556 BNB drain, with attacker EOA `0x14598f3a9f3042097486DC58C65780Daf3e3acFB` also the referral `neighbor`); in the wild ~$80K was drained across many bots repeating the loop. This file covers both. **Loss: ~3.0556 BNB (≈$880) from the game bank in the reproduced PoC — ~$80K total across bots in the wild; the 0.098 BNB per-run PoC is unbounded-repeatable.** Bug class: **broken state-machine guard / invariant → unbounded free in-game currency mint → cash-out for real BNB**.

| Field | Value |
|---|---|
| Date | 15 November 2022 — blocks **23,088,156** (`SheepFarm_exp`) and **23,089,184** (`SheepFarm2_exp`) |
| Chain / block | BSC |
| Vulnerable contract | `SheepFarm` `0x4726010da871f4b57b5031E3EA48Bde961F122aA` (v0.8.7, optimizer 200) — `register()` not writing `timestamp` |
| Victim | The `SheepFarm` game contract's own BNB balance (player deposits / prize pool) |
| Attacker | EOA `0x14598f3a9f3042097486DC58C65780Daf3e3acFB` (referral `neighbor`, live exploiter); 4 throw-away contracts e.g. `0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f`; PoC harness `0x7FA9385b…1496` |
| Attack txs | `0x5735026e5de6d1968ab5baef0cc436cc0a3f4de4ab735335c5b1bd31fa60c582` (exp); `0x8b3e0e3ea04829f941ca24c85032c3b4aeb1f8b1b278262901c2c5847dc72f1c` (exp2) |
| Loss | **3.0556 BNB (~$880) PoC**; ~$80K total in the wild; 0.098 BNB per `SheepFarm_exp` run (repeatable) |
| Bug class | Broken state-machine guard → unlimited free in-game currency → BNB cash-out |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SheepFarm_exp* and *SheepFarm2_exp* reproductions, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-ups for both entries (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SheepFarm_exp" / "SheepFarm2_exp" (rewrite)

`SheepFarm` tracks each player in a `Village` struct with **gems** (bought with BNB at `5e14 wei` = 1 gem via `addGems`) and **wool/money** yield, withdrawable to BNB at `5e12 wei/wool` via `withdrawMoney` (2% owner fee).

The onboarding function `register(neighbor)` hands every new user **20 gems** — a referral bonus — and is supposed to be callable **once per address**:

```solidity
require(villages[user].timestamp == 0, "just new users");   // L105
```

But `register()` **never writes `villages[user].timestamp`**; the timestamp is only set later, inside `addGems()` and `syncVillage()`. As long as the attacker never calls `addGems` first, `timestamp` stays `0` and the "one-time" guard passes **forever**. So:

- **`SheepFarm_exp`** (single tx): `register(neighbor)` **200×** → 4,000 free gems; `addGems{value: 5e14}` (0.0005 BNB) to set `timestamp` → +1 gem; `upgradeVillage(0/1/2)` → yield 240/hr; `sellVillage()` → 28,800 wool; `withdrawMoney(20000)` → **0.098 BNB** — a **196×** return, funded by other players' deposits and repeatable from fresh addresses.
- **`SheepFarm2_exp`** (4 contracts): `register(neighbor)` **402×** → 8,040 gems; `upgradeVillage(0..4)` → yield 1,300; `sellVillage()` → 156,000 wool; `withdrawMoney(156000)` → **0.7644 BNB** per contract and **3.0556 BNB** total for the four — draining the game's bank.

---

## Addendum — the registry reproduction in numbers

The registry entries `2022-11-SheepFarm_exp` (fork block **23,088,156**) and `2022-11-SheepFarm2_exp` (block **23,089,184**) fork BSC at the November 15, 2022 state:

- `SheepFarm_exp`: 200× `register` → 4,000 gems + 1 → yield 240/hr → 28,800 wool → `withdrawMoney(20000)` → **0.098 BNB** (tx `0x5735026e…c582`).
- `SheepFarm2_exp`: 402× `register` → 8,040 gems + 1 → yield 1,300 → 156,000 wool → `withdrawMoney(156000)` → **0.7644 BNB × 4 contracts = 3.0556 BNB** (tx `0x8b3e0e3e…2f1c`).
- Registry notes: Solidity v0.8.7 optimizer 200 runs; bug class "broken state-machine guard → unlimited free in-game currency (missing `timestamp` write in `register()`)".
