# 2024-09 — Planet Finance PLN (ETH): `_transfer` reaches `liqBurnAt()` on a **zero-amount** transfer from a fee-exempt address to the dead address — `transferFrom(teamWallet, dead, 0)` is free and permissionless — and `liqBurnAt()` drains the **pair's** entire PLN balance to `0xdEaD` (down to a fixed 100-PLN floor) then `pair.sync()`s: one side of the reserves is deleted with no WETH outflow → `x·y=k` broken: 164.99 WETH net (~$400K)

**Incident summary:** **`PLNTOKEN`** ("Planet Finance", PLN, `0xe0c218e1633A5C76d57Ff4f11149F07BfFF16aeA`, Ethereum, Solidity v0.8.19, optimizer 200; 9 decimals, 1B supply) is a deflationary meme token with a special `_transfer` branch: when a **fee-exempt** address sends tokens to the dead address it calls **`liqBurnAt()`** (PLNTOKEN.sol:712-716). `liqBurnAt()` (546-562) reads the **liquidity pair's** PLN balance, subtracts a `minimumTokens` floor (100 PLN = `100 * 10**9`), `_basicTransfer`s that entire remainder out of the pair to `0xdEaD`, then calls **`pair.sync()`**. That is an **uncompensated deletion of one side of the pool's reserves** — PLN leaves the pair with **no matching WETH outflow**, then the pair is forced to accept the shrunken balance as its new reserve — breaking the constant-product invariant `x·y=k` in the attacker's favor. Two design failures combine: (1) **the dead-address-burn branch lives in the fee-exempt path and is amount-independent** — it is reached *before* the amount is used, so a transfer of **0 tokens** triggers the full pool burn; the attacker only needs a fee-exempt `from` (the constructor marks `teamWallet` `0x3f5a63B89773986Fd436a65884fcD321DE77B832` `isExcludedFromFee`, line 495), and `transferFrom(teamWallet, dead, 0)` is free (zero amount needs no allowance) and callable by anyone; (2) **the burn floor is a fixed absolute 100 PLN**, not proportional to pool size, so the burn always wipes the pair's PLN reserve to ~100 PLN.

Attack (Ethereum mainnet, block **20,681,142**, **Sep 5, 2024**, tx `0xcc36283cee837a8a0d4af0357d1957dc561913e44ad293ea9da8acf15d874ed5`; attacker EOA `0x67404bcd629E920100c594d62f3678340F40D95a`, contract `0xbe01c53AD466Ef011e3f8A67F6E23C34E2e9976C`):
1. calls `transferFrom(teamWallet, 0xdead, 0)` → fee-exempt branch → `liqBurnAt()` burns the WETH/PLN pair's (`0x2b818DD5134CD1761dECdeaA157683a83D32C849`) PLN down to 100 PLN and `sync()`s;
2. swaps a tiny 0.9 ETH into the now PLN-starved pool and back out at the broken ratio, receiving **165.89 WETH**;
3. net **+164.993847 WETH (~$400K)**.

**Loss: ~$400K (164.99 WETH).** Bug class: **zero-amount transfer triggers uncompensated pool burn → `sync()` breaks `x·y=k`**.

| Field | Value |
|---|---|
| Date | Sep 5, 2024 (block **20,681,142**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PLNTOKEN` `0xe0c218e1633A5C76d57Ff4f11149F07BfFF16aeA` (v0.8.19) |
| Victim pool | WETH/PLN Uni-V2 pair `0x2b818DD5134CD1761dECdeaA157683a83D32C849` |
| Enabler | `teamWallet` `0x3f5a63B89773986Fd436a65884fcD321DE77B832` (fee-exempt) |
| Attacker | EOA `0x67404bcd…D95a` / contract `0xbe01c53A…976C` |
| Attack tx | `0xcc36283cee837a8a0d4af0357d1957dc561913e44ad293ea9da8acf15d874ed5` |
| Loss | **+164.99 WETH (~$400K)** |
| Bug class | 0-amount transfer burns pool, `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PLN_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "PLN_exp" (rewrite)

`transferFrom(teamWallet, dead, 0)` → `liqBurnAt` + `sync()` → pool PLN gone → round-trip for 165 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-PLN_exp` forks Ethereum at block **20,681,142**:

- PoC: 0.9 ETH in → 165.89 WETH out; **+164.993847 WETH** (tx `0xcc36283c…4ed5`).
- Registry notes: classes `vuln/logic/wrong-condition · vuln/logic/incorrect-state-transition`.
