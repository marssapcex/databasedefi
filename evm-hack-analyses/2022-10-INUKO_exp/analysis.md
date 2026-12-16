# 2022-10 — INUKO / SIG Bond: the LP valuation reads the pair's live `balanceOf(pair)` instead of `getReserves()`, so a 4.46M USDT donation (skimmed back) inflates a 760-LP deposit 20× and mints a 50,108 INUKO bond that sells for 18,407 USDT

**Incident summary:** The **`Bond`** contract (`0x09beDDae85a9b5Ada57a5bd7979bb7b3dd08B538`, Solidity v0.8.11, optimizer off; header warns "this contract has not been independently tested or audited") of the **SIG / Inuko** bond program lets users lock **INUKO/USDT LP tokens** and receive a "SIG" reward paid in **INUKO** (`0xEa51801b8F5B88543DdaD3D1727400c15b209D8f`, v0.8.7), sized on-chain from the **current spot value** of the deposited LP. The valuation chain `buyBond → LpToSig → LpToToken` prices an LP token as:

```
LpToToken = balanceOf(otherToken, pair) * 2 * lpAmount / pair.totalSupply()
```

It reads the pair's **live `balanceOf`** for the non-INUKO side (USDT), **not** the synced `getReserves()` — so an attacker can simply transfer USDT **directly into the pair** (no LP minted, no `sync()`), and every LP instantly appears far more valuable; because no LP is minted, `totalSupply()` doesn't move and the inflation lands entirely on the attacker's small LP position.

Attack (BSC, fork block **22,169,169**, Oct 2022; EOA `0xb12011c14e087766f30f4569ccaf735ec2182165`):
1. **borrow ~3.15M USDT from Venus** (Unitroller `0xfD36E2c2a6789Db23113685031d7F16329158384`) using flash-loaned WBNB/USDT/BUSD/ETH/BTCB (8 chained DODO DPP pools) as throwaway collateral → ~4.46M USDT of spending power;
2. **donate 4,464,921 USDT directly into the INUKO/USDT pair** `0xD50B9Bcd8B7D4B791EA301DBCC8318EE854d8B67` (token0 = USDT, token1 = INUKO) — the pair's USDT balance jumps ~242K → **4,707,650** (**~19.4×**) while `totalSupply` stays at 347,950 LP;
3. **call `buyBond(760.41 LP, 0)`** — `LpToToken` values the 760 LP at **20,576 USDT-equiv**, `LpToSig` converts to **48,181 INUKO**, and after the bond premium the contract records a bond worth **50,108.56 INUKO** for a deposit honestly worth ~1,058 USDT (~2,500 INUKO);
4. **`Pair.skim()`** the donated USDT back out and **repay the Venus loan** — manipulation costs nothing once unwound, all flash loans returned in the same tx;
5. warp 3 days to clear the bond lock, call **`claim(0)`**, receive **50,108.56 INUKO**;
6. sell INUKO into the real pool for **18,407 USDT** profit.

**Loss: ≈$18.4K — 18,407.05 USDT** (the Bond contract's INUKO reward inventory drained; attacker risked ~5 BNB of genuine capital). Bug class: **flash-loan price/oracle manipulation — LP valuation reads live `balanceOf(pair)` instead of `getReserves()`/TWAP**.

| Field | Value |
|---|---|
| Date | Oct 2022 (fork block **22,169,169**) |
| Chain / block | BSC |
| Vulnerable contract | `Bond` (SIG/Inuko bond program) `0x09beDDae85a9b5Ada57a5bd7979bb7b3dd08B538` (v0.8.11, opt off) |
| Mispriced asset | INUKO/USDT PancakeSwap V2 pair `0xD50B9Bcd8B7D4B791EA301DBCC8318EE854d8B67` |
| Reward token | INUKO `0xEa51801b8F5B88543DdaD3D1727400c15b209D8f` (v0.8.7) |
| Attacker | EOA `0xb12011c14e087766f30f4569ccaf735ec2182165` |
| Flash-loan sources | 8 chained DODO DPP pools (`dodo1..dodo8`); leverage via Venus Unitroller `0xfD36E2c2a6789Db23113685031d7F16329158384` |
| Loss | **≈$18.4K** — 18,407.05 USDT net (50,108.56 INUKO bond paid on an ~2,500 INUKO deposit) |
| Bug class | Flash-loan price/oracle manipulation — LP valuation reads live `balanceOf(pair)` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *INUKO_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "INUKO_exp" (rewrite)

The `Bond` contract lets users lock LP tokens and receive a "SIG" reward (paid in INUKO) whose size is computed on-chain from the **current spot value** of the deposited LP. The valuation chain `buyBond → LpToSig → LpToToken` prices an LP token as `balanceOf(otherToken, pair) * 2 * lpAmount / pair.totalSupply()` — reading the pair's **live `balanceOf`** for the USDT side, not the sync'd `getReserves()`. An attacker can transfer USDT directly into the pair (without minting LP and without `sync()`), and every LP instantly appears worth far more; since no LP is minted, `totalSupply()` does not move and the inflation lands on the attacker's small LP position.

1. Borrow **~3.15M USDT from Venus** with flash-loaned WBNB/ETH/BTCB/BUSD as throwaway collateral (~4.46M USDT spending power in one tx).
2. Donate **4,464,921 USDT** straight into the INUKO/USDT pair, raising its USDT balance ~242K → **4,707,650** (~19.4×) while `totalSupply` stays 347,950 LP.
3. Call **`buyBond(760.41 LP, 0)`**: `LpToToken` values those LP at **20,576 USDT-equiv**, `LpToSig` converts to **48,181 INUKO**, and after the bond premium the contract records a bond worth **50,108.56 INUKO** for a deposit honestly worth ~1,058 USDT.
4. **`Pair.skim()`** the donated USDT back out and repay Venus — manipulation costs nothing once unwound.
5. Warp 3 days, **`claim(0)`**, receive **50,108.56 INUKO**.
6. Sell INUKO into the real pool for **18,407 USDT** profit.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-INUKO_exp` forks BSC at block **22,169,169**:

- PoC: 8 DODO DPP flash loans + Venus borrow ≈3.15M USDT → donate 4,464,921 USDT into `0xD50B…8B67` → `buyBond(760.41 LP, 0)` → bond of **50,108.56 INUKO** recorded → `skim()` + repay → warp 3 days → `claim(0)` → sell INUKO → **18,407.05 USDT** profit.
- Registry notes: `Bond` v0.8.11 opt off, INUKO v0.8.7, PancakePair v0.5.16; bug class "flash-loan price/oracle manipulation — LP valuation reads live `balanceOf(pair)` instead of `getReserves()`/TWAP".
