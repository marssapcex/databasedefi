# 2024-10 — Lava Lending (Arbitrum): the `WETHUSDC_LP` collateral is a **wrapper whose UniV3 position is created for free in-tx** (`deposit()` pulls real WETH+USDC into the position and mints LP shares 1:1) — the per-token LP price itself is fair (`(r0·p0 + r1·p1) / totalSupply` via Chainlink), but nothing stops an attacker from stacking four flash loans, minting ~430,623 LP shares worth **$6.14M**, supplying them, borrowing 100% of every reserve, then withdrawing the collateral and repaying: ~$131.8K

**Incident summary:** **Lava Lending** is a near-verbatim **Aave V2** fork on Arbitrum (`LendingPool` proxy `0x3Ff516B89ea72585af520B64285ECa5E4A0A8986`, Solidity 0.6.12; `AaveOracle` `0x11A859…`). One listed collateral asset is not a plain ERC20 but **`WETHUSDC_LP`** (`0x6700b021a8bCfAE25A2493D16d7078c928C13151`), a wrapper representing a managed Uniswap-V3 WETH/USDC position as a fungible 12-decimal ERC20, priced via `ChangeDenominator` (`0x142247F71B11da7C6F3FCF01Af9908Db814c6eb9`) → `WrapperOracle` (`0xD13a2f836B608…`) as `LP price = (r0·p0 + r1·p1) / totalSupply` where `r0, r1` are the *fair reserves* of the UniV3 position at a **Chainlink-derived** `sqrtPriceX96` (so the per-token price is **not** spot-manipulable). The flaw is **not** the price — it is that the **collateral position itself is fully attacker-controlled and can be created/destroyed for free inside one transaction**: the wrapper's `deposit()` pulls real WETH+USDC into the UniV3 position and mints LP shares 1:1 to the caller. An attacker who flash-borrows millions can mint a huge, genuinely-backed LP position, post it as collateral, borrow against it, and unwind the collateral in the same transaction.

Attack (Arbitrum One, block **259,645,908**, **Oct 2024**, tx `0xb5cfa4ae4d6e459ba285fec7f31caf8885e2285a0b4ff62f66b43e280c947216`; attacker EOA `0x8a0dfb61cad29168e1067f6b23553035d83fcfb2`, contract `0x69fa61eb4dc4e07263d401b01ed1cfceb599dab8`):
1. **stacks four flash-loans** (Algebra → Aave-V3 → Saddle/SwapFlashLoan → Balancer);
2. **`deposit()` ≈ 1,403 WETH + 2.71M USDC** into the wrapper, minting ~**430,623 LP shares** backed by a **$6.14M** fair-valued UniV3 position;
3. supplies the LP shares to Lava Lending — borrowing power ≈ $6.14M;
4. **borrows 100% of every reserve** — 125,795.6 USDC (cUSDC reserve), 2.25 WETH, 0.00679 WBTC, 1 USDC;
5. withdraws the LP collateral and repays the flash loans, keeping the borrowed reserves: **~$131.8K**.

**Loss: ~$131.8K.** Bug class: **manipulable LP-token collateral oracle + self-controllable, flash-inflated collateral position**.

| Field | Value |
|---|---|
| Date | Oct 2024 (block **259,645,908**) |
| Chain / block | Arbitrum One |
| Vulnerable collateral | `WETHUSDC_LP` `0x6700b021a8bCfAE25A2493D16d7078c928C13151` |
| Victim protocol | Aave-V2 fork `LendingPool` `0x3Ff516B89ea72585af520B64285ECa5E4a0A8986` |
| LP oracle | `ChangeDenominator` `0x142247F7…6eb9` → `WrapperOracle` |
| Attacker | EOA `0x8a0dfb61…cfb2` / contract `0x69fa61eb…dab8` |
| Attack tx | `0xb5cfa4ae4d6e459ba285fec7f31caf8885e2285a0b4ff62f66b43e280c947216` |
| Loss | **1 USDC, 125,795.6 USDC, 0.00679 WBTC, 2.25 WETH (~$131.8K)** |
| Bug class | Flash-inflated self-controlled LP collateral |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LavaLending_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LavaLending_exp" (rewrite)

4 stacked flash loans → deposit ~1,403 WETH + 2.71M USDC → 430,623 LP collateral → borrow all reserves → unwind.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-LavaLending_exp` forks Arbitrum at block **259,645,908**:

- PoC: 430,623 LP shares ($6.14M fair value); total **≈ $131,758** drained (tx `0xb5cfa4ae…7216`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
