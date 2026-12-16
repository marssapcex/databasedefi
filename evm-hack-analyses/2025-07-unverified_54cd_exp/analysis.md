# 2025-07 — weETH LRT minter `0x54Cd…3525` (ETH): unprotected selector **`0x03b79c24(address recipient)`** reads the contract's `weETH.balanceOf(this)` and transfers it all to an arbitrary recipient — no `onlyOwner`/role guard: one call sweeps 106.93 weETH → 114.53 WETH

**Incident summary:** The vulnerable contract is a liquid-restaking-token (LRT) minter for **weETH** behind an ERC-1967 proxy `0x54Cd23460DF45559Fd5feEaaDA7ba25f89c13525` (→ unverified impl `0xBc4b1D58B28c4…`, Solidity v0.8.20 optimizer 200, with a UUPS proxy and SphereX on-chain firewall). Its dispatch table shows `depositWeEth(uint256,address,address,bool)`, `mintNrETH()`, `userLstBalances(address)`, `underlyingToLstRate()`, `getRate()`, `reprice()`, `multichainMintActive()`, `setMultichainManager(address)`. **It also exposes selector `0x03b79c24(address recipient)` — with no access-control check** — that reads the contract's *entire* `weETH` balance via `weETH.balanceOf(address(this))` and `transfer`s it to whatever `recipient` the caller passes in: a token "rescue/sweep" helper shipped **without an `onlyOwner`/role guard** (missing auth / missing modifier).

Attack (Ethereum mainnet, block **22,855,568**, **2025-07-05 21:03 UTC**, tx `0xa57ec56af91ec70517ca71ca50101958d9c2ec9fdb61edcf35a9081c375725c2`; attacker EOA `0xb750E3165de458EaE09904cC7Fad099632860B0f`, contract `0x1a61249f6F4F9813c55aa3B02C69438607272ed3`):
1. calls `0x03b79c24(attackerContract)` on the proxy → receives **106.929468 weETH** (`0xCd5fE23C85820F7B72D0926FC9b05b43E359b7ee`) for free;
2. sells it for **114.534060 WETH** through the Uniswap V3 WETH/weETH 0.01% pool (`0x202A6012894Ae5c288eA824cbc8A9bfb26A49b93`), paying the borrowed weETH back inside the V3 swap callback;
3. unwraps and forwards 114.534060 ETH to the EOA;
4. one call, no flash loan, no price manipulation — **~$285.7K** (≈$285.6K @ ~$2,494/ETH).

**Loss: ~$285.7K (106.93 weETH → 114.53 WETH).** Bug class: **missing access control — unprotected privileged token transfer ("rescue"/sweep)**.

| Field | Value |
|---|---|
| Date | 2025-07-05 (block **22,855,568**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | proxy `0x54Cd23460DF45559Fd5feEaaDA7ba25f89c13525` → impl `0xBc4b1D58…` (v0.8.20) |
| Asset drained | weETH `0xCd5fE23C85820F7B72D0926FC9b05b43E359b7ee` |
| Liquidation venue | Uni V3 WETH/weETH 0.01% `0x202A6012894Ae5c288eA824cbc8A9bfb26A49b93` |
| Attacker | EOA `0xb750E316…0B0f` / contract `0x1a61249f…2ed3` |
| Attack tx | `0xa57ec56af91ec70517ca71ca50101958d9c2ec9fdb61edcf35a9081c375725c2` |
| Loss | **106.93 weETH → 114.53 WETH (~$285.7K)** |
| Bug class | Unprotected sweep selector |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-unverified_54cd_exp/unverified_54cd_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_54cd_exp" (rewrite)

Call `0x03b79c24(attacker)` → proxy sends its 106.93 weETH → sell via Uni V3 → 114.53 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-unverified_54cd_exp` forks Ethereum at block **22,855,568**:

- PoC: **106.929468 weETH → 114.534060 WETH (~$285.7K)** (tx `0xa57ec56a…25c2`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
