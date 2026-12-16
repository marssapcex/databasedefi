# 2023-09 — BFCToken: on every sell-into-pair the token burns the carried-over `lastTx` (2% of the prior sell) **directly out of the pair's balance** and calls `pair.sync()` — a 100-iteration loop ratchets the BFC reserve 2,163.28 → 1 wei while BUSDT stays at 440,287, then a tiny sell buys the whole BUSDT side: 179.87 WBNB

**Incident summary:** **`BFCToken`** (`0x595eac4A0CE9b7175a99094680fbe55A774B5464`, Solidity v0.8.19, opt 1) is a reflection token with a per-trade tax. On every swap **into** the pair it carries forward a slice of the previous trade in `lastTx` (2% of the prior sell amount), and on the *next* trade it **burns that `lastTx` directly out of the pair's balance and calls `pair.sync()`** (BFCToken.sol:1716-1724) — an uncompensated deletion of one side of the pool's reserves, with the stock PancakePair (v0.5.16) pricing purely from cached `reserve0/reserve1`. Pumps of `lastTx` let the attacker shrink the pair's BFC reserve to **1 wei** while BUSDT stays untouched.

Attack (BSC, block **31,599,443**, **8 Sept 2023**, tx `0x8ee76291c1b46d267431d2a528fa7f3ea7035629500bba4f87a69b88fcaf6e23`; attacker EOA `0x7cb74265e3e2d2b707122bf45aea66137c6c8891`, contract `0x9180981034364f683ea25bcce0cff5e03a595bef`; pair BFC/BUSDT `0x71e1949A1180C0F945fe47C96f88b1a898760c05`; flash source BUSDT/WBNB pair `0x16b9a828…0daE`):
1. flash-borrows **400,000 BUSDT**, pumps the pool's BUSDT side to ~**440,287** with two buys;
2. runs a **100-iteration loop** of `BFC.transfer(pair, X); pair.skim(self); BFC.transfer(pair, 0)` — each transfer triggers `_burn(pair, lastTx)` + `sync()`, ratcheting BFC reserve **2,163.28 → 1,982.08 → … → 1 wei**;
3. sells a tiny BFC into the degenerate pool → **440,287 BUSDT** out;
4. repays 401,204 BUSDT, swaps leftover → **179.87 WBNB (~$38K, ~39,084 BUSDT net)**.

**Loss: ~$38K (179.87 WBNB).** Bug class: **token-side burn of pool balance + `sync()` desyncs the AMM reserve (broken `x·y = k`)**.

| Field | Value |
|---|---|
| Date | Sept 8, 2023 (block **31,599,443**) |
| Chain / block | BSC |
| Vulnerable contract | `BFCToken` `0x595eac4A0CE9b7175a99094680fbe55A774B5464` (v0.8.19, opt 1) |
| Victim pool | BFC/BUSDT pair `0x71e1949A1180C0F945fe47C96f88b1a898760c05` |
| Attacker | EOA `0x7cb74265…8891` / contract `0x91809810…5bef` |
| Attack tx | `0x8ee76291c1b46d267431d2a528fa7f3ea7035629500bba4f87a69b88fcaf6e23` |
| Loss | **+179.87 WBNB (~$38K)** |
| Bug class | `lastTx` burn of pair balance + sync |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BFCToken_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (@CertiKAlert)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BFCToken_exp" (rewrite)

100× deferred `lastTx` burn + sync → BFC reserve 2,163.28 → 1 wei → sell dust for 440,287 BUSDT → **179.87 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-BFCToken_exp` forks BSC at block **31,599,443**:

- PoC: ~440,287.23 BUSDT available after drain; net ~39,083.62 (tx `0x8ee76291…6e23`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/state-update`.
