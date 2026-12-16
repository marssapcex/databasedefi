# 2023-10 — LaEeb: fee-on-transfer token that **auto-swaps its accumulated fees into its own LaEeb/WBNB pair** — flash 8.6 WBNB, buy a huge bag, 10 rounds of transfer-into-pair then `skim()` the surplus back (each transfer mints fees + trips the auto-sell), then dump the bag: +1.81 WBNB

**Incident summary:** **`LaEeb`** (`0xa2B8A15A07385EA933088c6bcBB38B84c1051a58`, Solidity v0.8.7, opt 1; pair `0x3921E8cb14e2C08DB989FDF88D01220a0C53cC91`, PancakePair v0.5.16) is a reflection/dividend meme token (210 trillion supply). Its `_transfer()` charges a multi-bucket fee (marketing 100 bps, liquidity 50, LP 100, liquidity-dead 50, referral 100, plus dead; lines 1091-1142) on every AMM-side transfer, accumulates fees in the token contract, and **auto-swaps the accumulated fee tokens back into BNB by selling through the very same LaEeb/WBNB pair** (lines 1060-1086, driven by `swapAndLiquify`/`swapTokensForEthXH`/`swapTokensForEthYX`). Anyone who can force transfers — and Pancake `skim()` (PancakePair.sol:483-488) is free — can pump that auto-sell engine.

Attack (BSC, fork **33,053,187**, **2023-10-30**, tx `0x0d13a61e9dc81cfae324d3d80e49830d9bbae300f760e016a15600889a896a1b`; attacker EOA `0x7cb74265e3e2d2b707122bf45aea66137c6c8891`, contract `0x9180981034364f683ea25bcce0cff5e03a595bef`; DODO DPP flash 8.6 WBNB):
1. flashes **8.6 WBNB**, buys a gigantic LaEeb position from the pool;
2. **10 rounds** of transferring huge LaEeb back into the pair then `skim()`ing the surplus right back out — each round mints fee tokens and trips the auto-sell, dumping them into the pool and **siphoning WBNB out of the reserve** into the token contract while the attacker's LaEeb is recovered;
3. swaps the whole bag back → **10.41 WBNB** out of a pool holding ~17.27 WBNB (a pre-existing surplus over reserve1);
4. repays 8.6 WBNB → **+1.81 WBNB (~$370)** of genuine pool liquidity.

**Loss: ~$370 (1.81 WBNB).** Bug class: **fee-on-transfer token that auto-sells its own fees into its own AMM pair + permissionless `skim()`, breaking the constant-product invariant**.

| Field | Value |
|---|---|
| Date | 2023-10-30 (fork block **33,053,187**) |
| Chain / block | BSC |
| Vulnerable contract | `LaEeb` `0xa2B8A15A07385EA933088c6bcBB38B84c1051a58` (v0.8.7, opt 1) |
| Victim pool | LaEeb/WBNB pair `0x3921E8cb14e2C08DB989FDF88D01220a0C53cC91` |
| Attacker | EOA `0x7cb74265…8891` / contract `0x91809810…5bef` |
| Flash-loan source | DODO DPP `0x6098A563…B476` (8.6 WBNB) |
| Attack tx | `0x0d13a61e9dc81cfae324d3d80e49830d9bbae300f760e016a15600889a896a1b` |
| Loss | **+1.81 WBNB (~$370)** |
| Bug class | Auto-liquify fee swap + skim loop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LaEeb_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LaEeb_exp" (rewrite)

10× transfer-into-pair + `skim()` trips auto-sell → 10.41 WBNB out → **+1.81 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-LaEeb_exp` forks BSC at block **33,053,187**:

- PoC: pool actual WBNB 17.27; net **+1.81 WBNB** (tx `0x0d13a61e…6a1b`).
- Registry notes: classes `vuln/logic/fee-calculation · vuln/defi/slippage · vuln/oracle/price-manipulation`.
