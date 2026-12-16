# 2024-07 — MRP / WMRP (BSC): ERC-314 self-contained AMM where `_addLiquidity` mints LP against the **pre-inflation** reserves while `_removeLiquidity` pays out the BNB **with a raw `call` before burning** — the attacker's fallback **re-enters with a 58-BNB `_buy`**, inflating the reserve mid-redemption: +17.96 BNB

**Incident summary:** **`WMRP`** (`0x35F5cEf517317694DF8c50C894080caA8c92AF7D`, BSC, Solidity v0.8.24, optimizer 200) is an **ERC-314**-style "self-contained AMM" token paired with **`MRP`** (`0xA0Ba9d82014B33137B195b5753F3BC8Bf15700a3`): instead of an external pair, the contract itself holds BNB + WMRP and prices swaps off its own balances (`getReserves()` = `(address(this).balance − ETHLPReward, balanceOf(address(this)))`, contracts_WMRP.sol:350-356), with a Uniswap-V2-style LP system (`_addLiquidity`/`_removeLiquidity`) bolted on top of the single shared pool. MRP also forwards `handle(account, amount)` callbacks to registered trigger contracts (contracts_MRP.sol:296-326). Three composable flaws: (1) a time-windowed **add-liquidity trigger** (`getAddLiquidityTrigger`, 313-317) — once open, any BNB sent is routed to `_addLiquidity` instead of `_buy`, and MRP deposited via `handle()` is *minted as WMRP without being sold*; (2) **`_addLiquidity` mints LP against reserves measured right after the deposit** (i.e. the pre-attack pool), while **`_removeLiquidity` redeems those LP shares against the live reserve** (208-225); (3) **`_removeLiquidity` pays BNB out with a raw `call` *before* burning is finalized**, and that call lands in the attacker's `fallback`, which **re-enters the pool with a 58-BNB `_buy`**, inflating the BNB reserve mid-redemption (236-239) — deposit at the low price, withdraw at the high price, amplified by re-entrancy.

Attack (BSC, block **40,122,169**, **2024-07-02** 13:14 UTC, tx `0x4353a6d37e95a0844f511f0ea9300ef3081130b24f0cf7a4bd1cae26ec393101`; attacker EOA `0x132d9bbdbe718365af6cc9e43bac109a9a53b138`, contract `0x2bd8980a925e6f5a910be8cc0ad1cff663e62d9d`):
1. opens the add-liquidity window for itself;
2. deposits to mint LP at pre-inflation reserves, then redeems — the fallback re-enters with a 58-BNB `_buy` inflating the reserve;
3. walks out the WMRP pool's whole ~18.28 BNB tradeable reserve for **+17.9592 BNB**, then liquidates residual MRP through the MRP AMM.

**Loss: ~17.96 BNB.** Bug class: **broken AMM accounting — re-entrancy between `_addLiquidity` and `_removeLiquidity` lets LP shares be minted against a pre-inflation reserve and redeemed against a post-inflation reserve**.

| Field | Value |
|---|---|
| Date | 2024-07-02 (block **40,122,169**) |
| Chain / block | BSC |
| Vulnerable contract | `WMRP` `0x35F5cEf517317694DF8c50C894080caA8c92AF7D` (v0.8.24) |
| Companion token | `MRP` `0xA0Ba9d82014B33137B195b5753F3BC8Bf15700a3` |
| Victim / pool | `WMRP` contract itself (ERC-314 internal AMM) |
| Attacker | EOA `0x132d9bbd…b138` / contract `0x2bd8980a…2d9d` |
| Attack tx | `0x4353a6d37e95a0844f511f0ea9300ef3081130b24f0cf7a4bd1cae26ec393101` |
| Loss | **+17.9592 BNB** |
| Bug class | Re-entrant LP round-trip |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MRP_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MRP_exp" (rewrite)

Open add-liquidity trigger → mint LP at low reserves → `_removeLiquidity` raw-call fallback re-enters `_buy` 58 BNB → redeem at inflated reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-MRP_exp` forks BSC at block **40,122,169**:

- PoC: **+17.9592 BNB** from the ~18.28 BNB reserve (tx `0x4353a6d3…3101`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/defi/slippage`.
