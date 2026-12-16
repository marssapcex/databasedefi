# 2024-06 — APEMAGA (ETH): the public, unauthenticated **`family(address)`** forwards to `_approve_`, which despite the name **burns ~99.9% of the target account's balance** (`balance × 999/1000`; `amount = 0` always passes) — point it at the Uniswap V2 pair, `sync()`, and the token side of the reserves is obliterated with no WETH outflow: 9.25 WETH

**Incident summary:** **`APEMAGA`** (verified contract name `Tonken`, `0x56FF4AfD909AA66a1530fe69BF94c74e6D44500C`, Ethereum mainnet, Solidity v0.8.26, optimizer 1/200) is a tiny 18-decimal memecoin on a stripped-down OpenZeppelin ERC20 base, with two non-standard pieces: obfuscation helpers — `trading()` (Tonken.sol:98-101) computes a "magic" constant from the deployer address — and **`_approve_`** (221-235), a hidden **burn routine masquerading as an allowance setter**: it requires `owner == spender`, computes `accountBalance = (_balances[owner] + trading()) * 999 / 1000`, requires `accountBalance >= amount` (with `amount = 0` always true), then `_balances[owner] -= accountBalance; _totalSupply -= accountBalance;` and emits `Transfer(owner, address(0), accountBalance)`. The one-line public wrapper **`family(address account)`** (line 249) exposes it: `super._approve_(account, account, 0)`. Because `family()` takes an arbitrary `account` and has **no access control**, anyone can point it at the **Uniswap-V2 pair** (`0x85705829c2f71EE3c40A7C28f6903e7c797c9433`) and obliterate the pair's APEMAGA balance, then call `pair.sync()` so the pair adopts the slashed balance as its reserve — deleting one side of the reserves with **no matching WETH outflow** and collapsing APEMAGA's price.

Attack (Ethereum mainnet, block **20,175,261**, **June 2024**, tx `0x6beb21b53f5b205c088570333ec875b720e333b49657f7026b01ed72b026851e`; attacker EOA `0xb297735e9fb3e695ccce3963bfe042f318901ea0`, contract `0x8de6314058c0b7eea809881d73e69b425c01f0b5`):
1. calls `family(pair)` — the pair's APEMAGA balance drops to ~0.1%;
2. calls `pair.sync()`;
3. buys the now-nearly-free APEMAGA and swaps out the WETH side: ending **18.246306 WETH**, net **+9.246306 WETH (~$34K)**.

**Loss: ~9.25 WETH (~$34K).** Bug class: **public token-destroying backdoor (`family()`) → broken AMM `x·y = k` invariant via uncompensated reserve burn**.

| Field | Value |
|---|---|
| Date | June 2024 (block **20,175,261**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `APEMAGA` (Tonken) `0x56FF4AfD909AA66a1530fe69BF94c74e6D44500C` (v0.8.26) |
| Victim pool | APEMAGA/WETH pair `0x85705829c2f71EE3c40A7C28f6903e7c797c9433` |
| Attacker | EOA `0xb297735e…1ea0` / contract `0x8de63140…f0b5` |
| Attack tx | `0x6beb21b53f5b205c088570333ec875b720e333b49657f7026b01ed72b026851e` |
| Loss | **+9.246306 WETH** |
| Bug class | Public `family()` reserve burn |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *APEMAGA_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "APEMAGA_exp" (rewrite)

`family(pair)` burns 99.9% of pair's balance → `sync` → buy cheap → swap out WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-APEMAGA_exp` forks Ethereum at block **20,175,261**:

- PoC: ending 18.246306 WETH; net **+9.246306 WETH** (tx `0x6beb21b5…851e`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
