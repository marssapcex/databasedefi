# 2023-05 — NOON (NO): the token's internal `_transfer(from, to, amount)` is **public** with no allowance check — call `NO._transfer(pair, attacker, balanceOf(pair) − 1)`, `sync()` the gutted reserve to 1 wei, send the NO back and `swap()` out the entire 1.13645 WETH side

**Incident summary:** The **NO** token (`0x6fEAc5F3792065b21f85BC118D891b33e0673bD8`, closed source, pair `0x421A5671306CB5f66FF580573C1c8D536E266c93` — UniswapV2Pair v0.5.16, optimizer 999,999 runs) exposes its internal balance-moving primitive as a **public** function with the raw ERC-20-internal signature **`_transfer(address sender, address recipient, uint256 amount)`**. There is **no access control** and **no allowance check** on `sender`, so anyone can move tokens out of any address — including the AMM pair.

Attack (Ethereum mainnet, block **17,366,979**, ~29 May 2023, block ts 1685391671; reference: Hexagate report; PoC harness `ContractTest` `0x7FA9385b…1496`):
1. calls **`NO._transfer(Pair, attacker, balanceOf(Pair) − 1)`** — yanks essentially the pair's entire NO balance (`88,104,775,387,217,598,184,058,610,576` base units, all but 1 wei) into the attacker's account, no ETH/WETH paid;
2. calls **`Pair.sync()`** — the pair records its now-gutted NO balance (1 wei) as `reserve0` while `reserve1` (WETH) stays at **1.13645 WETH**; the constant product `k` collapses and NO's marginal price explodes;
3. sends the stolen NO **back** and (without re-syncing) calls **`Pair.swap()`** — with `reserve0 = 1` the giant NO inflow is treated as a swap input, paying out almost the entire WETH reserve.

**Loss: 1.13645 WETH (~$2K) — the pool's entire WETH liquidity, for gas only.** Bug class: **wrong function visibility — `_transfer(from, to, amount)` is publicly callable, allowing an un-owned, un-approved transfer of any holder's balance**.

| Field | Value |
|---|---|
| Date | ~2023-05-29 (block **17,366,979**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `NO` token `0x6fEAc5F3792065b21f85BC118D891b33e0673bD8` (closed source) |
| Victim pool | NO/WETH pair `0x421A5671306CB5f66FF580573C1c8D536E266c93` |
| Reference | Hexagate report (`twitter.com/hexagate_/status/1663501545105702912`) |
| Loss | **1.13645 WETH (~$2K)** |
| Bug class | Public `_transfer()` with no auth/allowance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NOON_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NOON_exp" (rewrite)

`NO._transfer(pair, attacker, balance−1)` → `pair.sync()` (reserve0 = 1 wei) → return NO → `pair.swap()` → **1.13645 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-NOON_exp` forks Ethereum at block **17,366,979**:

- PoC: `_transfer` out → `sync` → return → `swap` → **+1.136449063099364001 WETH**.
- Registry notes: Pair v0.5.16 opt 999999; classes `vuln/access-control/missing-auth · vuln/logic/missing-allowance · vuln/oracle/price-manipulation`.
