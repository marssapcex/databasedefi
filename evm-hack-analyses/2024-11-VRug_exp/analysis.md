# 2024-11 — VRUG (ETH): someone transferred **850,000,000 VRUG directly into the pair without `sync()`** — reserve1 (88.85M) lags the real balance (938.85M) — and inside `swap()` the input is inferred as `balance1 − (reserve1 − amount1Out)`, so the phantom donation passes the K-check as if the swapper had deposited it: a passing MEV bot calls `pair.swap(2.9039 WETH, 0, …)` supplying nothing: 2.9039 WETH

**Incident summary:** **`VRUG`** ("Vitalik's Rug", `0xC273979bd37AD379D0a274956c49BFe0B9eD88D9`, Ethereum; a completely vanilla OpenZeppelin ERC20, no fee-on-transfer/rebasing/hooks, VRUG.sol:16-39) trades in the stock UniswapV2 pair `0x8Cc0c46000A6a4097F9C62293CE62eE5B81E6dfd` (Solidity v0.5.16, optimizer 999999). Someone (deployer / a holder) transferred **850,000,000 VRUG** directly into the pair **without calling `sync()` or trading through it**. A UniswapV2 pair stores reserves separately from real balances and reconciles only inside `swap()`, `mint()`, `burn()`, `sync()` (UniswapV2Pair.sol:368-381) — so after the donation stored `reserve1` (88,849,203 VRUG) lagged the actual balance (938,849,203 VRUG) by exactly the 850M gift. Inside `swap()`, the amount "deposited" is inferred as `amount1In = balance1 − (reserve1 − amount1Out)` (472): because `balance1` already contained the 850M phantom donation, the pair believed the swapper had deposited 850M VRUG **when in fact they deposited nothing**, and the constant-product K-check (477) passed on that phantom input.

Attack (Ethereum mainnet, block **21,138,659**, **Nov 7, 2024** 22:09 UTC, tx `0x5e151627dc06ec4f2db5be2f48248f320ad3450aba42b1bbd00131bcbaa4f0ae`; caller EOA `0x080086911D8c78008800FAE75871a657b77d0082`, beneficiary MEV bot `0x0000E0Ca771e21bD00057F54A68C30D400000000`):
1. the passing MEV bot simply calls `pair.swap(2903872687851807969, 0, mev, "")` — **2.90 WETH out and supplying nothing**;
2. the K-check passes on the phantom 850M VRUG input; the pair pays the entire profit: **2.9038726878518077 WETH (~$8.4K)**, draining ~90% of the pool's WETH reserve;
3. no flash loan, no capital, no contract — the donated value was free to anyone who noticed.

**Loss: ~$8.4K (2.9039 WETH).** Bug class: **stale AMM reserve vs. actual balance — untracked token donation harvested via `swap()`**.

| Field | Value |
|---|---|
| Date | Nov 7, 2024 (block **21,138,659**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | UniswapV2Pair `0x8Cc0c46000A6a4097F9C62293CE62eE5B81E6dfd` (v0.5.16) |
| Token | VRUG `0xC273979bd37AD379D0a274956c49BFe0B9eD88D9` |
| Victim | The 850M VRUG donor / LPs |
| Attacker | EOA `0x08008691…0082` / beneficiary MEV bot `0x0000E0Ca…0000` |
| Attack tx | `0x5e151627dc06ec4f2db5be2f48248f320ad3450aba42b1bbd00131bcbaa4f0ae` |
| Loss | **+2.9039 WETH (~$8.4K)** |
| Bug class | Unsynced donation harvested via `swap()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *VRug_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "VRug_exp" (rewrite)

850M VRUG donated unsynced → `swap(2.9 WETH, 0)` passes K-check on phantom input → MEV bot takes WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-VRug_exp` forks Ethereum at block **21,138,659**:

- PoC: reserve1 88,849,203 vs balance 938,849,203 VRUG; **+2.9038726878518077 WETH** (tx `0x5e151627…f0ae`).
- Registry notes: classes `vuln/defi/slippage · vuln/oracle/spot-price`.
