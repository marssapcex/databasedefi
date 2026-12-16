# 2025-01 — MCAI (ETH): `_decreaseAllowance` **returns 0 whenever `msg.sender == _taxWallet`**, so the hard-coded tax wallet can call `transferFrom` on any holder with **zero allowance** — pull 99.99% of the MCAI in the Uniswap V2 pair into a helper, `sync()` the pair, and sell it back: 12.03 ETH

**Incident summary:** **MCAI** (Memecast AI, `0x810B5902CB2ac2Fa63dFE4A6935EA32aED975cc8`, Ethereum, solc v0.8.26, no optimizer) is a generic fee-on-transfer meme token with a Uniswap V2 MCAI/WETH pool. Its ERC-20 `transferFrom` does **not** enforce the spender allowance normally: `_decreaseAllowance` deliberately returns `0` whenever `msg.sender == _taxWallet` — effectively an **unlimited allowance on every account** for the tax-wallet role. Two privileged roles exist: `_owner` (Ownable; `rescueETHFromMCAI()`, `launchMCAI`) and `_taxWallet` (set to deployer in constructor, reassignable via `setTaxWallet`, gated by a separate `_deployer` variable, not `onlyOwner`). The attacker, controlling the tax-wallet key, used exactly this to pull 99.99% of the MCAI sitting in the pair (`0x660a…A4fE`) directly into a fresh helper contract (no pair approval, no router), then `sync()` lets anyone realign the pair's reserves and the attacker sells the MCAI back.

Attack (Ethereum mainnet, block **21,720,380**, **2025-01**, tx `0xfbe3bc868d555ef617bb1c32d1d8d5ec8b825bf2b4795dd99b47b321f36f3c21`; attacker EOA `0x0C8ecf2BbF9361fa2DD0Bd29ea473FB790aB7fEE`, attack contract = tax wallet `0xdDF062714911A2e59996Eb94A57b7040Ea44309D`):
1. as `_taxWallet`, calls `transferFrom(pair, helper, 99.99% of pair's MCAI)` with zero allowance — the allowance check is bypassed;
2. `sync()`s the pair (reserves now missing the MCAI) and sells the MCAI back into the pair / WETH;
3. net **≈12.028506355387210510 ETH (~$12 ETH / ETH)** — asserted `> 11 ether` in the PoC.

**Loss: ~12.03 ETH.** Bug class: **a hard-coded `_taxWallet` can call `transferFrom` against any holder with zero allowance because `_decreaseAllowance` deliberately returns 0 whenever `msg.sender == _taxWallet`** (centralization/backdoor).

| Field | Value |
|---|---|
| Date | 2025-01 (block **21,720,380**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MCAI `0x810B5902CB2ac2Fa63dFE4A6935EA32aED975cc8` (solc v0.8.26) |
| Attacker | EOA `0x0C8ecf2B…7fEE` / tax wallet `0xdDF06271…309D` |
| Attack tx | `0xfbe3bc868d555ef617bb1c32d1d8d5ec8b825bf2b4795dd99b47b321f36f3c21` |
| Loss | **≈12.0285 ETH** |
| Bug class | Tax-wallet allowance bypass |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MCAI_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MCAI_exp" (rewrite)

Tax wallet `transferFrom` pair's whole MCAI with no allowance → `sync()` → sell back → 12 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-MCAI_exp` forks Ethereum at block **21,720,380**:

- PoC: **≈12.028506355387210510 ETH** extracted (tx `0xfbe3bc86…3c21`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/centralization · vuln/logic/wrong-condition`.
