# 2023-05 — ERC20TokenBank / ExchangeBetweenPools: `doExchange()` is permissionless and market-sells the bank's entire 119,023.52 USDC into Curve yPool with `min_dy = 0` — flash 120,000 USDC to skew the pool, trigger the forced swap at ~99.96% loss, unwind for +111,500.39 USDC

**Incident summary:** **`ExchangeBetweenPools`** (`0x765b8d7Cd8FF304f796f4B6fb1BCf78698333f6D`, Solidity v0.5.10, optimizer 200 runs) rebalances a partner treasury: its **`doExchange()`** pulls USDC out of **`ERC20TokenBank`** (`0x9Ab872A34139015Da07EE905529a8842a6142971`, which holds **119,023.52 USDC** and whitelists `ExchangeBetweenPools` via `issue()`) and immediately **market-sells all of it** into the Curve **yPool** (`0x45F783CCE6B7FF23B2ab2D70e416cdb7D6055f51`) via `exchange_underlying(1, 2, camount, 0)` — the last argument, **`min_dy`, is hard-coded to `0`**. No oracle, no slippage bound, and the function is **callable by anyone**.

Attack (Ethereum mainnet, fork block **17,376,906**, ~May 2023, tx `0x578a195e05f04b19fd8af6358dc6407aa1add87c3167f053beb990d6b4735f26`; attacker EOA `0xc0ffeebabe5d496b2dde509f9fa189c25cf29671`, contract `0x7c28e0977f72c5d08d5e1ac7d52a34db378282b3`; Uniswap V3 USDC/DAI pool `0x5777d92f208679DB4b9778590Fa3CAB3aC9e2168` flash):
1. **flash-borrows 120,000 USDC**;
2. **skews Curve yPool** by dumping the 120,000 USDC in (USDC→USDT) — USDC side heavy, USDT side scarce;
3. **calls `doExchange()`**: the bank's **119,023.52 USDC** is sold into the poisoned pool with `min_dy = 0` for only **47.39 USDT** (~99.96% loss), bloating the USDC side further;
4. **swaps back** the attacker's USDT for **231,512.39 USDC**;
5. repays the flash loan (120,012 USDC) and keeps **+111,500.39 USDC** — essentially the victim bank's whole balance, no privileges required.

**Loss: ~$111,500 (111,500.39 USDC).** Bug class: **missing slippage protection (`min_dy = 0`) on a forced, permissionlessly-triggerable Curve swap**.

| Field | Value |
|---|---|
| Date | ~May 2023 (fork block **17,376,906**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ExchangeBetweenPools` `0x765b8d7Cd8FF304f796f4B6fb1BCf78698333f6D` (v0.5.10, opt 200) |
| Victim funds | `ERC20TokenBank` `0x9Ab872A34139015Da07EE905529a8842a6142971` (119,023.52 USDC) |
| Manipulated AMM | Curve yPool `0x45F783CCE6B7FF23B2ab2D70e416cdb7D6055f51` |
| Flash source | Uniswap V3 USDC/DAI pool `0x5777d92f208679DB4b9778590Fa3CAB3aC9e2168` |
| Attacker EOA / contract | `0xc0ffeebabe5d496b2dde509f9fa189c25cf29671` / `0x7c28e097…82b3` |
| Attack tx | `0x578a195e05f04b19fd8af6358dc6407aa1add87c3167f053beb990d6b4735f26` |
| Loss | **~$111,500.39 USDC** |
| Bug class | Zero-slippage permissionless Curve swap sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ERC20TokenBank_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ERC20TokenBank_exp" (rewrite)

`doExchange()` sells the bank's 119,023.52 USDC to Curve yPool with `min_dy = 0`, open to anyone. Flash 120,000 USDC → dump USDC→USDT → `doExchange()` yields 47.39 USDT → swap back 231,512.39 USDC → repay 120,012 → **+111,500.39 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-ERC20TokenBank_exp` forks Ethereum at block **17,376,906**:

- PoC: Uniswap V3 120,000 USDC flash → skew yPool → `doExchange()` → swap back → **+111,500.39 USDC** (tx `0x578a195e…5f26`).
- Registry notes: v0.5.10; classes `vuln/defi/slippage · vuln/defi/sandwich-attack · vuln/logic/missing-validation`.
