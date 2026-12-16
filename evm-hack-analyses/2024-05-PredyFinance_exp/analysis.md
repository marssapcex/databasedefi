# 2024-05 — Predy Finance (Arbitrum): `registerPair()` is **permissionless**, so an empty new pair can be created for WETH/USDC; and `settle()` only checks the pool's **raw ERC-20 balance** before vs after the lock — `take()` the whole balance in the trade callback, then `supply()` it back into your own new pair (mints LP, restores the snapshot), withdraw after the trade: 83.91 WETH + 219,585.74 USDC (~$464K)

**Incident summary:** **`PredyPool`** (impl `0x7b8b944AB2f24C829504a7a6D70fce5298f2147c`, EIP-173 proxy `0x9215748657319B17fecb2b5D086A3147BFBC8613`, Arbitrum, Solidity v0.8.19, optimizer 200) is Predy V6's monolith custodying **all** assets for **all** pairs in one `GlobalData` (src_types_GlobalData.sol:16-24), with LP positions as ERC-20 supply tokens (`supply()`/`withdraw()`) and trades through a flash-accounting lock (à la Uniswap V4). Two design flaws compose: (1) **`registerPair()` is permissionless** (src_PredyPool.sol:109-111) — anyone can add a pair for **any tokens**, including WETH/USDC, starting with an empty supply-token ledger while the pool's real ERC-20 balance still contains everyone else's deposits; (2) **the lock/settlement accounting nets a "take" against a re-deposit** — during `trade()` the caller becomes the locker and gets a `predyTradeAfterCallback` (TradeLogic.sol:68-86), inside which they may `take()` tokens (src_PredyPool.sol:309-311); when the lock is finalized, `settle()` only checks the pool's **raw ERC-20 balance before vs after** (GlobalData.sol:88-112) — it does not distinguish tokens still owned by the protocol from tokens the locker just took.

Attack (Arbitrum One, block **211,107,441**, **May 14, 2024**, tx `0xbe163f651d23f0c9e4d4a443c0cc163134a31a1c2761b60188adcfd33178f50f`; attacker EOA `0x76b02ab483482740248e2ab38b5a879a31c6d008`, contract `0xb79714634895f52a4f6a75eceb58c96246370149`):
1. registers a new WETH/USDC pair for free;
2. in the trade callback, `take()`s the pool's **entire** WETH and USDC balance, then immediately `supply()`s those same tokens back into **their own** freshly-registered pair — minting LP shares and **restoring the pool's ERC-20 balance to the snapshot value**, so `settle()` returns 0 and `finalizeLock()`'s `BaseTokenNotSettled` guard passes;
3. after the trade, `withdraw()`s the LP shares: **83.91 WETH + 219,585.74 USDC (~$464K)**.

**Loss: ~$464K.** Bug class: **broken settlement accounting (take-then-redeposit netting bypass) + permissionless pair registration**.

| Field | Value |
|---|---|
| Date | May 14, 2024 (block **211,107,441**) |
| Chain / block | Arbitrum One |
| Vulnerable contract | `PredyPool` impl `0x7b8b944AB2f24C829504a7a6D70fce5298f2147c`; proxy `0x9215748657319B17fecb2b5D086A3147BFBC8613` |
| Attacker | EOA `0x76b02ab4…d008` / contract `0xb7971463…0149` |
| Attack tx | `0xbe163f651d23f0c9e4d4a443c0cc163134a31a1c2761b60188adcfd33178f50f` |
| Loss | **83.91 WETH + 219,585.74 USDC** |
| Bug class | Take/redeposit netting bypass |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PredyFinance_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "PredyFinance_exp" (rewrite)

Register pair → callback `take()` + `supply()` back → settle sees flat balance → withdraw LP.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-PredyFinance_exp` forks Arbitrum at block **211,107,441**:

- PoC: **83.91 WETH + 219,585.74 USDC ≈ $464K** (tx `0xbe163f65…f50f`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/access-control/missing-auth · vuln/logic/missing-validation`.
