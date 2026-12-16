# 2023-06 — Compounder Finance: vault shares price off `StrategyDAICurve.balanceOf()` → Curve y-pool `get_virtual_price()` → yDAI's `getPricePerFullShare()` from a spot balance read — flash 1,239,990 DAI, deposit 200,000 DAI into a near-empty vault for 1,342,703 cDAI, inflate y-pool, redeem 234,379 DAI (+27,136.84) — ~$27.17M historically

**Incident summary:** **Compounder Finance** is a yearn/iearn-style aggregator. Its **`cVault_DAI`** (`0x2381742592ab54dC2e89f193AF682D914A8b24C1`, Solidity v0.6.12, optimizer 50,000 runs) prices `cDAI` shares off `balance()` = vault DAI + `StrategyDAICurve.balanceOf()` (`0xaf274e912243b19B882f02d731dacd7CD13072D0`). That strategy values its position using the **Curve y-pool's `get_virtual_price()`** (`0x45F7…5f51`), which is computed from the underlying yToken `getPricePerFullShare()` values — and each yToken (e.g. `yDAI` `0x16de…Bd01`) prices its shares from a **spot balance read** (`_calcPoolValueInToken()` → `DAI.balanceOf(yDAI)`). All are readable and movable **within a single transaction** with enough capital.

Attack (Ethereum mainnet, fork at block **17,426,064**, June 2023, tx `0xcff84cc137c92e427f720ca1f2b36fbad793f34ec5117eed127060686e6797b1`; Uniswap V3 DAI/USDC pool `0x5777…2168` flash 1,239,990 DAI; attacker EOA `0x0e816b0d0a66252c72af822d3e0773a2676f3278`, contract `0x2d7973177d594237a9b347cd41082af4cbb40f2b`):
1. **deposits 200,000 DAI into `cVault_DAI`** while the vault is nearly empty, minting an outsized **1,342,703 cDAI**;
2. **deposits 1,000,000 DAI into yDAI** (882,026 yDAI) and runs a sequence of Curve y-pool exchanges plus `StrategyDAICurve.deposit()`, **inflating `get_virtual_price()`** and hence the strategy's reported value;
3. **redeems the 1,342,703 cDAI** — with `balance()` inflated, the redemption pays **234,379 DAI** for the 200,000 DAI deposit (**+27,136.84** in this PoC slice);
4. unwinds Curve positions and withdraws yDAI, recovering **1,032,871 DAI** for 911,019 yDAI.

**Loss: ~$27.17M historically (PoC slice nets +27,136.84 DAI).** Bug class: **vault share-price inflation via a manipulable, reserve-derived oracle (`get_virtual_price()` → `getPricePerFullShare()`) inside the same transaction**.

| Field | Value |
|---|---|
| Date | June 2023 (fork at block **17,426,064**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `cVault_DAI` `0x2381742592ab54dC2e89f193AF682D914A8b24C1` (v0.6.12) |
| Vulnerable strategy | `StrategyDAICurve` `0xaf274e912243b19B882f02d731dacd7CD13072D0` |
| Mispriced primitive | iearn `yDAI` `0x16de…Bd01` + Curve y-pool `0x45F7…5f51` |
| Flash source | Uniswap V3 DAI/USDC pool `0x5777…2168` (1,239,990 DAI) |
| Attacker EOA / contract | `0x0e816b0d…3278` / `0x2d797317…0f2b` |
| Attack tx | `0xcff84cc137c92e427f720ca1f2b36fbad793f34ec5117eed127060686e6797b1` |
| Loss | **~$27.17M historically (+27,136.84 DAI in PoC)** |
| Bug class | Share-price inflation via `get_virtual_price()` manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CompounderFinance_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CompounderFinance_exp" (rewrite)

Vault `balance()` = strategy value = Curve `get_virtual_price()` = yDAI spot `getPricePerFullShare()`. Flash 1,239,990 DAI → deposit 200,000 → 1,342,703 cDAI → inflate y-pool via 1M DAI into yDAI + exchanges + strategy deposit → redeem 234,379 DAI → **+27,136.84** (slice of ~$27.17M).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-CompounderFinance_exp` forks Ethereum at block **17,426,064**:

- PoC: 1,239,990 DAI flash → mint 1,342,703 cDAI → inflate y-pool → redeem → **+27,136.84 DAI** (tx `0xcff84cc1…97b1`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/reentrancy/single-function · vuln/governance/flash-loan-attack`.
