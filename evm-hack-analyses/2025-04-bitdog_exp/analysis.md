# 2025-04 — BITDOG (BSC): `changeRouterVersion(uint256,address)` — the only writer of `uniswapV2Router`/`uniswapPair` — is declared **`public`** with the intended `onlyOwner` left as a comment — swap the router for an attacker helper that drains the token contract's collected BNB: 2.10 BNB

**Incident summary:** **BITDOG** (`0x4BBb53252B0ceE84e6824e85989Ea2EddEec25F1`, BSC, verified) is a "tax-and-liquify" meme token: every non-exempt transfer takes a fee routed to `address(this)` (`takeFee`, BITDOG.sol:726); each `_transfer` checks whether `contractTokenBalance = balanceOf(address(this))` has crossed `minimumTokensBeforeSwap` (10 tokens…); `swapAndLiquify` splits and sells the swap half for BNB via `uniswapV2Router`, then re-adds liquidity; the external calls go through `uniswapV2Router` and the pair used for fee/limit bookkeeping is `uniswapPair` — **two ordinary storage slots**. **The single fatal flaw: `changeRouterVersion(uint256,address)`, the only function that writes those two slots, is declared `public` — the `onlyOwner` guard exists only as a comment** (`/* onlyOwner */`). Anyone can point the router at an attacker-controlled helper, which then gets the token contract's BNB when `swapAndLiquify` next fires — a missing modifier / missing owner check with price-manipulation outcome. (A second, subtler ingredient sits in `swapAndLiquify` itself.)

Attack (BSC, block **48,728,493**, **2025-04**, tx `0xc0dcad5927446b9fa560be74a76efa0805e67d4c4cd486a48e9e4248287d777e`; attacker EOA `0x7B6A1F878bf29430788e743Ee149eD2a3202F136`, contract `0xDFdF4A3eC9Ca12cCB46DaabDC65b41ea852136ae`):
1. calls the public `changeRouterVersion(...)` to install its own router/pair;
2. triggers `swapAndLiquify` via a transfer; the fake router captures the BNB collected inside the token contract;
3. from 0 BNB to **2.101368297037048768 BNB** (~2.10 BNB).

**Loss: 2.10 BNB.** Bug class: **`changeRouterVersion()` is `public` with the intended `onlyOwner` restriction left as a comment, so anyone can swap the token's Uniswap router/pair for an attacker-controlled helper**.

| Field | Value |
|---|---|
| Date | 2025-04 (block **48,728,493**) |
| Chain / block | BSC |
| Vulnerable contract | BITDOG `0x4BBb53252B0ceE84e6824e85989Ea2EddEec25F1` |
| Attacker | EOA `0x7B6A1F87…F136` / contract `0xDFdF4A3e…36ae` |
| Attack tx | `0xc0dcad5927446b9fa560be74a76efa0805e67d4c4cd486a48e9e4248287d777e` |
| Loss | **2.101368297037048768 BNB** |
| Bug class | Public `changeRouterVersion` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-bitdog_exp/bitdog_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "bitdog_exp" (rewrite)

Call public `changeRouterVersion` → set attacker router → `swapAndLiquify` sends contract BNB → 2.10 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-bitdog_exp` forks BSC at block **48,728,493**:

- PoC: attacker 0 → **2.101368297037048768 BNB** (tx `0xc0dcad59…777e`).
- Registry notes: classes `vuln/access-control/missing-modifier · vuln/access-control/missing-owner-check · vuln/oracle/price-manipulation`.
