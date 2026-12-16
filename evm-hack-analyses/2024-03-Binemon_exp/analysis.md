# 2024-03 — Binemon (BIN, BSC): `sweepTokenForMarketing()` is **public and unguarded** and, whenever the contract's BIN pile ≥ `tokenForMarketing`, market-sells exactly 1,000,000 BIN into the pair with `amountOutMin = 0` — a stranger can force a large, price-moving sell at will: call it 12× to crush the price, buy cheap, sell after re-inflation: +0.209752 WBNB

**Incident summary:** **`Binemon`** (`0xe56842Ed550Ff2794F010738554db45E60730371`, Solidity **v0.7.6**, opt 200) is a fee-on-transfer token (buy 2% / sell 5%) that accumulates the sell fee in BIN inside its own contract (`_transfer` sends the 5% sell fee to `address(this)`, Binemon.sol:1197-1208). **`sweepTokenForMarketing()`** (Binemon.sol:1214-1219) is **public and unguarded** — anyone can call it, and when the contract's BIN balance ≥ `tokenForMarketing` it performs a fixed-size market sell of `tokenForMarketing` BIN into the **BIN/WBNB** PancakeSwap pair (`0xe432afB7283A08Be24E9038C30CA6336A7cC8218`) via `swapExactTokensForETHSupportingFeeOnTransferTokens` with `amountOutMin = 0`. That single sell is large, permissionlessly triggered, and its size is fixed and known — so it can be sandwiched.

Attack (BSC, block **36,864,395**, **Mar 11, 2024**, tx `0x1999bb5c11a8d8bfa7620fc5cc37f5bc59c1a99d7a9250a8d6076c93bbdbeb5f`; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`, contract `0x132e1ea5db918dae00eef685b845c409a83dfa82`):
1. **pre-sell squeeze** — calls `sweepTokenForMarketing()` **12 times** first; each dumps 1,000,000 BIN for ~2.3→1.2 WBNB, driving the price down (WBNB reserve ~70→50; BIN reserve ~29.6M→41.6M) — the contract's own BIN pile is the ammunition and the attacker pays nothing;
2. **buy cheap** — buys 812,168 BIN for 1 WBNB at the depressed price;
3. **re-inflate** — a simulated other buyer adds 10 WBNB, pushing the price back up (organic buy pressure / second attacker-controlled account on-chain);
4. **sell high** — sells the 812,168 BIN back for more WBNB than spent: **+0.207952 WBNB**.

**Loss: ~0.2 BNB (PoC +0.207952 WBNB).** Bug class: **permissionless token-rebalance swap (`sweepTokenForMarketing`) without price-impact/timing control → sandwichable market-sell of contract-held tokens**.

| Field | Value |
|---|---|
| Date | Mar 11, 2024 (block **36,864,395**) |
| Chain / block | BSC |
| Vulnerable contract | `Binemon` `0xe56842Ed550Ff2794F010738554db45E60730371` (v0.7.6) |
| Victim pool | BIN/WBNB pair `0xe432afB7283A08Be24E9038C30CA6336A7cC8218` |
| Attacker | EOA `0x835b45d3…c502` / contract `0x132e1ea5…fa82` |
| Attack tx | `0x1999bb5c11a8d8bfa7620fc5cc37f5bc59c1a99d7a9250a8d6076c93bbdbeb5f` |
| Loss | **+0.207952 WBNB** |
| Bug class | Public price-moving buyback/sweep |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Binemon_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Binemon_exp" (rewrite)

12× public `sweepTokenForMarketing()` crushes price → buy 812k BIN → re-inflate → sell → **+0.208 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-Binemon_exp` forks BSC at block **36,864,395**:

- PoC: 12 sweeps; 1 WBNB → 812,168 BIN; net **+0.207952 WBNB** (tx `0x1999bb5c…eb5f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/sandwich-attack`.
