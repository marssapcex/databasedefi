# 2024-04 — FIL314 (ERC314, BSC): the self-contained AMM's `hourBurn()` is **permissionless** and burns **0.25% of the contract's token reserve** every call — while the `ethBalance` BNB side stays put — so the token price collapses; buy the reserve cheap and drain the built-in BNB: 14.08 BNB

**Incident summary:** **FIL314** (`0xE8A290c6Fc6Fa6C0b79C9cfaE1878d195aeb59aF`, BSC, Solidity v0.8.19, optimizer off) is an **ERC314**-style token — instead of pairing with PancakeSwap it embeds its **own single-sided AMM inside the token contract**: the "reserves" are `ethBalance` (ERC314.sol:60) and `_balances[address(this)]` (:100); prices come straight off them via `getReserves()` (245-247) and constant-product `getAmountOut`/`sell` (297-308, 379-426); buys arrive through `receive()` (314-326, 428-435) and `addLiquidity()` seeds BNB locked until `blockToUnlockLiquidity` (257-273). Its **`hourBurn()`** (358-366) is **permissionless**: `hourBurnTime` is set by the call itself and `burnHour = _balances[address(this)] * 2500 / 1000000` (0.25% of the token reserve) — it shrinks **only the token reserve** while `ethBalance` is untouched, collapsing the constant-product `k` and letting a caller burn repeatedly to crush the price (the sibling dividend tracker `0x73CB8B07eBE2B3678c8DEd169C01Be6f7Eb8d434` and marketing fee receiver `0x1864f873Ec4a154b4350e0A28D25fFbbFcb781b6` are unrelated).

Attack (BSC, block **37,795,991**, **Apr 12, 2024**, tx `0x9f2eb13417190e5139d57821422fc99bced025f24452a8b31f7d68133c9b0a6c`; attacker EOA `0x4645863205b47a0a3344684489e8c446a437d66c`, contract `0xde521fbbbb0dbcfa57325a9896c34941f23e96a0`):
1. calls `hourBurn()` repeatedly to shrink the token reserve (~0.25% each), pumping the price;
2. buys the reserve tokens for a tiny amount of BNB;
3. sells them back into the contract's built-in AMM to take the BNB side: **14.128413 BNB received, net +14.078413 BNB (~14 BNB)**.

**Loss: ~14.08 BNB.** Bug class: **broken AMM invariant via a permissionless, un-compensated reserve burn (ERC314 reserve manipulation)**.

| Field | Value |
|---|---|
| Date | Apr 12, 2024 (block **37,795,991**) |
| Chain / block | BSC |
| Vulnerable contract | `ERC314` (FIL314) `0xE8A290c6Fc6Fa6C0b79C9cfaE1878d195aeb59aF` (v0.8.19, opt off) |
| Victim pool | built-in AMM: `ethBalance` + `_balances[address(this)]` |
| Attacker | EOA `0x46458632…d66c` / contract `0xde521fbb…96a0` |
| Attack tx | `0x9f2eb13417190e5139d57821422fc99bced025f24452a8b31f7d68133c9b0a6c` |
| Loss | **+14.08 BNB** |
| Bug class | Permissionless `hourBurn` reserve burn |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FIL314_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FIL314_exp" (rewrite)

Repeated public `hourBurn()` shrinks token reserve → buy reserve cheap → sell → **+14.08 BNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-FIL314_exp` forks BSC at block **37,795,991**:

- PoC: 14.128413 BNB received; net **+14.078413 BNB** (tx `0x9f2eb134…0a6c`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
