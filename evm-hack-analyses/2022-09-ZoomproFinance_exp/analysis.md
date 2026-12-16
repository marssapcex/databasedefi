# 2022-09 — Zoompro Finance (ZOOM): the pool prices ZOOM against a freely-mintable FakeUSDT quote asset, so 1M FakeUSDT donated via the permissionless `batchToken()` + `sync()` lifts the price and a 3M USDT round-trip nets 61,160 USDT

**Incident summary:** The **"Zoompro / ZOOM"** ecosystem on BSC prices its **$ZOOM** token (`ProToken` "ZOOM NFT" / "$ZOOM", `0x9CE084C378B3E65A164aeba12015ef3881E0F853`, Solidity v0.8.0, optimizer 200, supply 6,666,666,666,666 × 1e18) through a PancakeSwap-style pair whose ***quote* asset is FakeUSDT** (`0x62D51AACb079e882b1cb7877438de485Cba0dD3f`) — not Tether; BlockSec noted it is not standard BEP-20 (emits no Transfer events). The FakeUSDT supply can be minted and distributed at will via a companion **Batch token**'s permissionless **`batchToken()`** (`0x47391071824569F29381DFEaf2f1b47A4004933B`; selector `0x1e69fcc4`; unverified and **no access control** — the project had also left 1M FakeUSDT in it). Because the pair prices Zoom purely from its **current reserves**, the attacker shifts them for free:

1. **flash-borrow 3,000,000 USDT** from the KIMO/WBNB pair via a `pancakeCall` callback;
2. **buy Zoom** through the custom router `0x5a9846062524631C01ec11684539623DAb1Fae58` (`buy()`): 3,000,000 USDT → 3,000,000 FakeUSDT → **≈424.38 billion Zoom** out of the FakeUSDT/Zoom pair `0x1c7ecBfc48eD0B34AAd4a9F338050685E66235C5`;
3. **donate 1,000,000 FakeUSDT** directly into the pair via `batchToken([pair],[1e24], FakeUSDT)` and call **`sync()`** — raising the FakeUSDT side of the reserves from 18.20M → 19.20M while the Zoom side is unchanged, so each Zoom redeems for more FakeUSDT;
4. **sell the entire Zoom bag** through the router's `sell()`: 424.38B Zoom → **3,070,160 FakeUSDT** → **3,070,160 USDT** (draining the FakeUSDT/USDT pool `0xf72Fd2A9cDF1DB6d000A6181655e0F072fc47208`);
5. **repay 3,000,000 × 1.003 = 3,009,000 USDT** and keep **61,160 USDT**.

Attacker EOA `0xc578d755cd56255d3ff6e92e1b6371ba945e3984`, contract `0xb8d700f30d93fab242429245e892600dcc03935d`; tx `0xe176bd9cfefd40dc03508e91d856bd1fe72ffc1e9260cd63502db68962b4de1a`; BSC block **21,055,930**, 2022-09-05 (BlockSec's alert, Sep 6, measured profit **~61,160 BSC-USD**). **Loss: ≈61,160 USDT in a single flash-loan transaction** (PeckShield/SlowMist report the campaign ≈$61K). Bug class: **price-oracle / AMM-reserve manipulation — protocol prices Zoom against a freely-mintable FakeUSDT reserve that the attacker inflates with a donate + `sync()` before dumping**.

| Field | Value |
|---|---|
| Date | 2022-09-05 (block **21,055,930**) |
| Chain / block | BSC |
| Vulnerable contract | `ProToken` ("$ZOOM" / "ZOOM NFT") `0x9CE084C378B3E65A164aeba12015ef3881E0F853` (Solidity v0.8.0, optimizer 200) — priced against a mintable quote asset |
| Quote asset | FakeUSDT `0x62D51AACb079e882b1cb7877438de485Cba0dD3f` (not Tether; non-standard) |
| Batch token (mint/donate) | `0x47391071824569F29381DFEaf2f1b47A4004933B` — permissionless `batchToken()` (0x1e69fcc4) |
| Victim pools | FakeUSDT/Zoom pair `0x1c7ecBfc48eD0B34AAd4a9F338050685E66235C5`; FakeUSDT/USDT pool `0xf72Fd2A9cDF1DB6d000A6181655e0F072fc47208` |
| Custom router | `0x5a9846062524631C01ec11684539623DAb1Fae58` (`buy()` / `sell()`) |
| Attacker | EOA `0xc578d755cd56255d3ff6e92e1b6371ba945e3984`; contract `0xb8d700f30d93fab242429245e892600dcc03935d` |
| Attack tx | `0xe176bd9cfefd40dc03508e91d856bd1fe72ffc1e9260cd63502db68962b4de1a` |
| Loss | **≈61,160 USDT** (BlockSec: 61,160 BSC-USD profit) |
| Bug class | Price-oracle / AMM-reserve manipulation — freely-mintable quote asset inflated with donate + `sync()` |

## Sources (analysis articles)

1. **BlockSec** — alert thread on the Zoompro transaction, Sep 6, 2022 — <https://x.com/BlockSecTeam/status/1567027459207606273>
2. **d1rrick** — *zoompro 攻击事件分析与复现* (attack analysis and reproduction), Sep 9, 2022 — <https://mirror.xyz/0x10d8674534838B824E00C1b0B1d652bFCb67eB07/riX5pg8GFgQzEYdghK1cSx6jVPp5n1WiWn1QR1oinFo>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. BlockSec — alert thread (rewrite)

**Alert | Our monitoring system detected a weird transaction (`0xe176b…`), and the "attack" profit is around 61,160 BSC-USD.** Analysis: (1) borrow BSC-USD via flash loan, buy USDT, and swap to **$Zoom** (@ZoomproFinance); (2) call `0x47391071824569f29381dfeaf2f1b47a4004933b`'s **`0x1e69fcc4`** function and it will send **1M USDT to the ZOOM/USDT pair**; (3) the price of Zoom/USDT rises after calling the pair's **`sync`**; (4) swap Zoom to USDT, buy BSC-USD and return the flash loan. Notes: (1) the "USDT" mentioned here is not Tether USDT — it is the non-open-source address `0x62d51aacb079e882b1cb7877438de485cba0dd3f`, and it is not a standard BEP-20 token because it doesn't emit any transfer events when making transfers. (2) Only PancakeSwap, where the attacker borrowed the flash loan, is open source among these AMMs.

---

## 2. d1rrick — "zoompro attack analysis and reproduction" (rewrite)

Project website zoompro.finance — from the project's site JS one can tell this project is probably a scam fork. Key contracts: **FakeUSDT** `0x62D51AAC…0D3f`; **batch-transfer contract** `0x47391071824569F29381DFEaf2f1b47A4004933B`; **FakeUSDT/token pool** `0x1c7ecBfc48eD0B34AAd4a9F338050685E66235C5`; **victim token ZOOM** `0x9CE084C378B3E65A164aeba12015ef3881E0F853`. To make airdrops convenient the project deployed a **batch token-minting contract** — and for some reason sent **1M FakeUSDT** into it. That contract is not open source **and has no permission control: anyone can call it**; presumably the attacker found it by scanning the project address's transaction history. Attack hash: `0xe176bd9cfefd40dc03508e91d856bd1fe72ffc1e9260cd63502db68962b4de1a`.

The attacker **flash-loaned 3M USDT from a Pancake pool**, then called the victim contract's **`buy`** method to buy a large amount of tokens; now holding a huge bag, the attacker used the batch-transfer contract to move its **1M FakeUSDT into the pair** and called the pair's **`sync`** to force-update the reserves — the price rises, effectively pumping the attacker's own holdings — then the attacker dumped: **final profit ≈$61K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-ZoomproFinance_exp` forks BSC at block **21,055,930**:

- PoC: KIMO/WBNB `pancakeCall` flash loan of 3,000,000 USDT → router `buy()` 3M USDT → 3M FakeUSDT → **≈424.38B Zoom**; `batchToken([pair],[1e24], fUSDT)` + **`sync()`** lifts the fUSDT reserve 18.20M → 19.20M; router `sell()` 424.38B Zoom → **3,070,160 USDT**; repay **3,009,000 USDT** → **+61,160 USDT**.
- Registry notes: ProToken v0.8.0, optimizer 200; bug class "price-oracle / AMM-reserve manipulation — protocol prices Zoom against a freely-mintable FakeUSDT reserve that the attacker inflates with a donate + `sync()` before dumping".
