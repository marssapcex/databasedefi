# 2025-07 — RANT Token (BSC): a **self-transfer** (`recipient == address(this)`) triggers `_sellBurnLiquidityPairTokens` which burns RANT **out of the AMM pair's balance** and `sync()`s — no WBNB leaves — collapsing the RANT reserve to 1 while WBNB stays: 311.48 BNB

**Incident summary:** `RANTToken` (`0xc321AC21A07B3d593B269AcdaCE69C3762CA2dd0`, BSC, v0.8.20, optimizer 1 run, pragma `^0.8.10`) is a "deflationary + auto-burn" meme token with three features that manipulate the AMM pair directly: auto-burn `_autoBurnLiquidityPairTokens` (:2072-2102, 17 bps per hour via `super._transferSub(uniswapPair, …)`); and **sell-burn on self-transfer** — when a non-pair, non-whitelisted address sends RANT *to the token contract itself* (`recipient == address(this)`), `_transfer` calls `_sellBurnLiquidityPairTokens(amount)` (:2045-2070) which **destroys RANT directly out of the AMM pair's balance** (90% to `0xdead`, 10% to a "node" contract) and calls **`pair.sync()`** — no WBNB ever leaves the pair: an uncompensated one-sided reserve deletion breaking `x·y = k`.

Attack (BSC, block **52,974,381**, **July 5, 2025**, tx `0x2d9c1a00cf3d2fda268d0d11794ad2956774b156355e16441d6edb9a448e5a99`; attacker EOA `0xad2cb8f48e74065a0b884af9c5a4ecbba101be23`, contract `0x1e2d48e640243b04a9fa76eb49080e9ab110b4ac`; RANT/WBNB pair `0x42A93C3aF7Cb1BBc757dd2eC4977fd6D7916Ba1D`):
1. flash-borrows **2,813.77 WBNB** from a PancakeV3 BSC-USD/WBNB pool;
2. buys the pool down: swaps 2,813.77 WBNB → 96,605,739 RANT (reserves `311.86 WBNB / 107.3M RANT` → `3,125.63 WBNB / 10.73M RANT`);
3. **self-transfers 10,733,970 RANT to the RANT contract** → `_sellBurnLiquidityPairTokens` burns ~9.66M RANT from the pool to dead + 1.07M to the node, then `sync()` — collapsing the pool's RANT reserve **10.73M → 1** while WBNB stays at **3,125.63**;
4. sells the attacker's remaining RANT through `rant_center.sell_rant(...)`/router into the degenerate pool → **3,125.63 WBNB** out;
5. repays 2,814.05 WBNB → net **+311.48 BNB (~$190K at the time)** (after 0.1 BNB sent to a validator).

**Loss: ~311.48 BNB (~$190K).** Bug class: **broken AMM invariant via an uncompensated, self-transfer-triggered pool reserve burn (`_burn(uniswapPair, …)` + `pair.sync()`)**.

| Field | Value |
|---|---|
| Date | 2025-07-05 (block **52,974,381**) |
| Chain / block | BSC |
| Vulnerable contract | `RANTToken` `0xc321AC21A07B3d593B269AcdaCE69C3762CA2dd0` (v0.8.20) |
| Victim pool | RANT/WBNB pair `0x42A93C3aF7Cb1BBc757dd2eC4977fd6D7916Ba1D` |
| Attacker | EOA `0xad2cb8f4…be23` / contract `0x1e2d48e6…b4ac` |
| Attack tx | `0x2d9c1a00cf3d2fda268d0d11794ad2956774b156355e16441d6edb9a448e5a99` |
| Loss | **+311.48 BNB (~$190K)** |
| Bug class | Self-transfer pair burn + sync |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-RANTToken_exp/RANTToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "RANTToken_exp" (rewrite)

Flash 2,813.77 WBNB → buy RANT → self-transfer 10.73M RANT → pair RANT burned+`sync()` to 1 → sell remaining → +311.48 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-RANTToken_exp` forks BSC at block **52,974,381**:

- PoC: repay 2,814.05 WBNB; **+311.48 BNB** (tx `0x2d9c1a00…5a99`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/state-update`.
