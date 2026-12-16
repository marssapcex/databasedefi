# 2023-02 — Platypus Finance: `PlatypusTreasure._getLPUnitPrice()` prices LP collateral off the pool's `liability` (promised) rather than `cash` — 44M USDC flash-deposit → borrow 41,794,533 USP → withdraw the collateral → dump USP into the stableswap pool; ~$8.5M

**Incident summary:** **Platypus** is an Avalanche single-sided stableswap whose `Pool` `0x66357dCaCe80431aee0A7507e2E361B7e2402370` mints LP-asset tokens (`LPUSDC`, `0xAEf735B1E7EcfAf8209ea46610585817Dc0a2E16`, stakeable in `MasterPlatypus` `0xfF6934aAC9C94E1C39358D4fDCF70aeca77D0AB0`). **`PlatypusTreasure`** (impl `0xbcd6796177aB8071F6a9ba2C3e2E0301Ee91BEf5`, proxy `0x061da45081ACE6ce1622b9787b68aa7033621438`, Solidity v0.8.15, optimizer 200 runs) accepts those LP tokens as collateral to borrow the native stablecoin **USP** (`0xdaCDe03d7Ab4D81fEDdc3a20fAA89aBAc9072CE2`). `_getLPUnitPrice` computes `unitPrice = underlyingPrice * liability / totalSupply` — **`liability`** is the *promised* (deposit + accumulated) liability owed to LPs, **not** the **`cash`** actually available to redeem an LP token; the NatSpec even admits *"Withdrawal loss is not considered here"*. And `borrow()` checks only the borrow limit (`collateralFactor × collateralUSD`), **not whether the collateral can actually be retrieved** — there is no lock forcing the borrower to keep the LP staked after borrowing.

Attack (Avalanche, fork block **26,343,613**, 16 Feb 2023, tx `0x1266a937c2ccd970e5d7929021eed3ec593a95c68a99b4920c2efa226679b430`; PoC `ContractTest` `0x7FA9385b…1496`, live EOA `0x3534…` per PeckShield):
1. `Pool.deposit`s **44M flash-loaned USDC** into `LPUSDC`;
2. stakes the LP in `MasterPlatypus` (pid 4), reads `borrowLimitUSP` = **41,794,533 USP**, and borrows that full amount;
3. `Master.emergencyWithdraw` + `Pool.withdraw` reclaims the original **44,000,100 USDC** — Treasure is left holding an LP debt position backed by nothing;
4. dumps the borrowed USP via `swapUSPToOtherToken` into the stableswap pool (8.75M of the 41.79M in one leg), draining the stableswap pool's other reserves (USDC/USDC.e/USDT/USDT.e/BUSD/DAI.e);
5. final attacker balances: **USP 33,044,533** plus **~8,522,146** in drained stables — **~$8.5M**.

**Loss: ~$8.5M (41,794,533 USP unbacked borrow; ~8,522,146 stables drained).** Bug class: **over-valued LP collateral — `_getLPUnitPrice` prices an LP token off the pool's `liability` rather than its `cash`, letting a borrower mint USP against inflated collateral, withdraw the underlying, and leave the debt unbacked**.

| Field | Value |
|---|---|
| Date | Feb 16, 2023 (fork block **26,343,613**) |
| Chain / block | Avalanche |
| Vulnerable contract | `PlatypusTreasure` impl `0xbcd6796177aB8071F6a9ba2C3e2E0301Ee91BEf5` (proxy `0x061da45081ACE6ce1622b9787b68aa7033621438`, v0.8.15, opt 200) |
| Victim pool / vault | Platypus stableswap `Pool` `0x66357dCaCe80431aee0A7507e2E361B7e2402370`; `MasterPlatypus` `0xfF6934aAC9C94E1C39358D4fDCF70aeca77D0AB0` |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` (live EOA `0x3534…`) |
| Attack tx | `0x1266a937c2ccd970e5d7929021eed3ec593a95c68a99b4920c2efa226679b430` |
| Loss | **~$8.5M** (41,794,533 USP + ~8,522,146 stables) |
| Bug class | LP collateral valued at `liability` instead of `cash`; collateral withdrawable post-borrow |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Platypus_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **PeckShield** — Platypus Finance alert — <https://twitter.com/peckshield>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Platypus_exp" (rewrite)

`PlatypusTreasure` prices LP collateral with `_getLPUnitPrice = underlyingPrice * liability / totalSupply`, using the pool's `liability` (promised) rather than `cash` (redeemable); NatSpec admits withdrawal loss is ignored. `borrow()` only enforces the borrow limit.

44M USDC flash → `Pool.deposit` → stake LPUSDC (pid 4) → borrow **41,794,533 USP** → `emergencyWithdraw` + `Pool.withdraw` recovers 44,000,100 USDC → `swapUSPToOtherToken` drains the stableswap pool's USDC/USDT/BUSD/DAI.e reserves. Ends with 33,044,533 USP + ~8.52M stables.

---

## 2. PeckShield — Platypus Finance alert (rewrite)

PeckShield flagged the ~$8.5M Avalanche drain and the live attacker EOA (`0x3534…`).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-Platypus_exp` forks Avalanche at block **26,343,613**:

- PoC: 44M USDC flash → LPUSDC → borrow 41,794,533 USP → withdraw 44,000,100 USDC collateral → swap USP → **~8,522,146 stables + 33,044,533 USP** (tx `0x1266a937…b430`).
- Registry notes: PlatypusTreasure v0.8.15 opt 200; classes `vuln/oracle/price-manipulation · vuln/logic/price-calculation`.
