# 2023-07 — Libertify (LibertiVault): `_deposit()` captures `nav` **once at the top**, then makes an external 1inch V4 swap call before reading `totalSupply()` and minting — register your contract as the 1inch executor, re-enter `deposit()` from the callback, and the outer call mints against a stale `nav`: 123.84 WETH + 56,234 USDT (~$452K) for ~0.004 WETH

**Incident summary:** **`LibertiVault`** (EIP-1167 clones; impl `0x089d9868b58eF37D5804281e106d9B7E71A4D05f`, victim WETH/USDT clone `0x9c80a455ecaca7025A45F5fa3b85Fd6A462a447b`, Solidity v0.8.17, optimizer 10,000) is an ERC-4626-style two-asset vault. Its `deposit()` calls `_deposit()`, which makes an **external call to the 1inch V4 aggregation router in the middle of the share-minting logic** — and crucially **before** reading `totalSupply()` and minting shares (lines 357-410). 1inch's `swap()` calls a caller-supplied executor, and the attacker registers **its own contract** as that executor, so the swap re-enters the vault. The outer `deposit()` captured `nav` **once at the top**; the reentrant inner `deposit()` runs to completion and inflates `totalSupply()`; when control returns, the outer call computes its share mint from the now-larger `supply` but the **stale `nav`**, over-minting massively.

Attack (Polygon, fork block **44,941,584**, **11 July 2023**, tx `0x7320accea0ef1d7abca8100c82223533b624c82d3e8d445954731495d4388483`; attacker EOA `0xfd2d3ffb05ad00e61e3c8d8701cb9036b7a16d02`, contract `0xdfcdb5a86b167b3a418f3909d6f7a2f2873f2969`; Aave flash loan 5M USDT as 1inch swap liquidity):
1. `deposit()` → 1inch swap → attacker's executor callback → **`fallback()` re-enters `deposit()`** (test `Libertify_exp.sol:115-122`);
2. inner deposit completes, mints shares, inflates `totalSupply()`;
3. outer deposit mints against the stale `nav` → attacker holds the lion's share of an inflated supply;
4. `exit()` (lines 170-196) burns shares and pays out pro-rata: **123.839984391882505334 WETH + 56,234.454518 USDT (~$452K)** from the vault's ~129.41 WETH + 81,476 USDT, on ~0.004 WETH seed capital.

**Loss: ~$452K (123.84 WETH + 56,234 USDT).** Bug class: **reentrancy → ERC-4626-style share inflation (stale NAV / read-after-external-call)**.

| Field | Value |
|---|---|
| Date | July 11, 2023 (fork block **44,941,584**) |
| Chain / block | Polygon |
| Vulnerable contract | `LibertiVault` clone `0x9c80a455ecaca7025A45F5fa3b85Fd6A462a447b` (impl `0x089d9868…D05f`, v0.8.17, opt 10000) |
| Victim assets | ≈129.41 WETH + 81,476 USDT |
| Attacker | EOA `0xfd2d3ffb…6d02` / contract `0xdfcdb5a8…2969` |
| Attack tx | `0x7320accea0ef1d7abca8100c82223533b624c82d3e8d445954731495d4388483` |
| Loss | **123.84 WETH + 56,234 USDT (~$452K)** |
| Bug class | Deposit reentrancy via 1inch callback |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Libertify_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Libertify_exp" (rewrite)

1inch executor `fallback()` re-enters `deposit()`; stale `nav` + inflated `totalSupply()` → over-mint shares → `exit()` → **123.84 WETH + 56,234 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Libertify_exp` forks Polygon at block **44,941,584**:

- PoC: final balances **123.839984391882505334 WETH** and **56,234,454,518 USDT** (tx `0x7320acce…8483`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/arithmetic/precision-loss`.
