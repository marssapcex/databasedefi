# 2025-03 — SIR (Leverage) Vault (ETH): transient slot 1 is overloaded with the Uniswap V3 pool address and then the minted APE amount (which equals the attacker's first-deposit collateral) — `uniswapV3SwapCallback`'s only check is `msg.sender == tload(1)`, the `nonReentrant` modifier clears only slot 0, so slot 1 persists: CREATE2 a forwarder at that address and call the callback directly: 17,814.86 USDC + 1.4085 WBTC + 119.87 WETH

**Incident summary:** SIR ("Synthetics Implemented Right") is a leverage protocol: a **`Vault` singleton** (`0xB91AE2c8365FD45030abA84a4666C4dB074E53E7`, Solidity v0.8.28, optimizer 20,000 runs) holds all collateral and mints **APE** (leveraged long) and **TEA** (LP/stable); each `(debtToken, collateralToken, leverageTier)` is one vault. The Vault uses **EVM transient storage** (EIP-1153, `tstore`/`tload`): **slot 0** is the reentrancy lock (set/cleared by `nonReentrant`); **slot 1** is overloaded — during `mint(...)` with a debt token it stores the Uniswap V3 pool address (Vault.sol:217-219); the callback then **overwrites slot 1 with the freshly-minted APE/TEA amount** (299-301). Fatal combination: (1) **`uniswapV3SwapCallback`'s only authorization check is `require(msg.sender == tload(1))`** (256-262); (2) `nonReentrant` **only clears slot 0**, never slot 1 (124-146) — so whatever slot 1 holds when `mint()` finishes **persists for the rest of the transaction**; (3) on the **first** mint of a fresh vault, `amount = collateralIn + reserveApes` with `reserveApes == 0`, i.e. **amount = collateralIn**, fully attacker-controlled (APE.sol:223-225). The attacker chooses slot 1's value: size the deposit so the mint returns exactly `uint160(deploymentAddress)`, then use `ImmutableCreate2Factory` to deploy a tiny forwarder at that address — now `msg.sender == tload(1)`. That callback's `isETH=true` branch does `TransferHelper.safeTransfer(debtToken, tload(1), debtTokenToSwap)` (283-286), an arbitrary transfer of any token held by the Vault.

Attack (Ethereum mainnet, fork at block **22,157,899**, **March 30, 2025**, tx `0xa05f047ddfdad9126624c4496b5d4a59f961ee7c091e7b4e38cee86f1335736f`; attacker EOA `0x27defcfa6498f957918f407ed8a58eba2884768c`, contract `0xea55fffae1937e47eba2d854ab7bd29a9cc29170`, CREATE2 forwarder `0x00000000001271551295307acc16ba1e7e0d4281`; PoC author rotcivegaf):
1. first mint with a chosen collateral amount so slot 1 ends as the forwarder's future address;
2. deploys the forwarder at that address via CREATE2;
3. the forwarder calls `uniswapV3SwapCallback(...)` — passes the `msg.sender == tload(1)` check — and triggers the transfer of the Vault's debt tokens;
4. drained **17,814.86 USDC + 1.4085 WBTC + 119.87 WETH ≈ $353.8K**.

**Loss: ~$353.8K.** Bug class: **broken access control via reusable/attacker-controllable transient storage slot (`tstore`/`tload`); missing slot clearing in the reentrancy guard**.

| Field | Value |
|---|---|
| Date | March 30, 2025 (fork block **22,157,899**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Vault` (SIR) `0xB91AE2c8365FD45030abA84a4666C4dB074E53E7` (v0.8.28) |
| Attacker | EOA `0x27defcfa…768c` / main `0xea55fffa…9170` / forwarder `0x0000000000127155…4281` |
| Attack tx | `0xa05f047ddfdad9126624c4496b5d4a59f961ee7c091e7b4e38cee86f1335736f` |
| Loss | **17,814.86 USDC + 1.4085 WBTC + 119.87 WETH (~$353.8K)** |
| Bug class | Transient-storage slot reuse auth bypass |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-LeverageSIR_exp/LeverageSIR_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "LeverageSIR_exp" (rewrite)

First mint sets tload(1) to chosen value → CREATE2 forwarder at it → call `uniswapV3SwapCallback` → transfer Vault tokens.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-LeverageSIR_exp` forks Ethereum at block **22,157,899**:

- PoC: **17,814.86 USDC + 1.4085 WBTC + 119.87 WETH** (tx `0xa05f047d…736f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/reentrancy/single-function`.
