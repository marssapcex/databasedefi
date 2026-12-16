# 2024-09 — Shezmu (ETH): the vault's **collateral token** exposes a public, unprotected `mint(address,uint256)` — mint `type(uint128).max − 1` free collateral, `addCollateral()` prices it via Chainlink (≈$63,168/token) → credit limit ≈$1.5e25, `borrow()` 99,999,159,998 ShezUSD (vault mints 98,999,168,398 after 1% origination fee), dump: ~$4.9M

**Incident summary:** Shezmu is an over-collateralized CDP/stablecoin protocol — a fork of the JPEG'd-style **ERC20Vault** design: deposit a whitelisted collateral token, `addCollateral()`, then `borrow()` up to ~70% of its USD value (via an `ERC20ValueProvider` reading a Chainlink aggregator × `baseCreditLimitRate`) in the stablecoin **ShezUSD**. It got the stablecoin side right — `ShezmuUSD.mint()` is `MINTER_ROLE`-gated, held only by the vault (ShezmuUSD.sol:33-39) — but got the **collateral token** catastrophically wrong: the collateral token at **`0x641249dB01d5C9a04d1A223765fFd15f95167924`** exposes a **public, unprotected `mint(address,uint256)`**; anyone could mint themselves an arbitrary amount of the collateral asset for free. The entire over-collateralization guarantee rests on the assumption that the collateral token is hard to acquire. The Vault proxy is `0x75a04A1FeE9e6f26385ab1287B20ebdCbdabe478` → `ERC20Vault` impl (v0.8.17, optimizer 200).

Attack (Ethereum mainnet, block **20,794,865** (fork at **20,794,864**), **Sep 20–21, 2024**, tx `0x39328ea4377a8887d3f6ce91b2f4c6b19a851e2fc5163e2f83bbc2fc136d0c71`; attacker EOA `0xa3a64255484ad65158af0f9d96b5577f79901a1d`, contract `0xEd4B3d468DEd53a322A8B8280B6f35aAE8bC499C`):
1. **mints** `type(uint128).max − 1 ≈ 3.4 × 10³⁸` units of the collateral token to itself for free;
2. **deposits** it via `vault.addCollateral()` — valued at the Chainlink price (≈$63,168/token) → credit limit ≈ **$1.5 × 10²⁵**;
3. **borrows** 99,999,159,998 ShezUSD (far below the credit limit; only `borrowAmountCap` binds) → the vault mints ≈ **98,999,168,398 ShezUSD** after the 1% origination fee;
4. dumps ShezUSD into its liquidity pools for **≈$4.9M** of real value. The collateral is worthless → the debt is unrepayable and ShezUSD is backed by nothing.

**Loss: ~$4.9M.** Bug class: **missing access control on a privileged `mint()` (unlimited fake-collateral mint → over-borrow)**.

| Field | Value |
|---|---|
| Date | Sep 20–21, 2024 (block **20,794,865**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Shezmu collateral token `0x641249dB01d5C9a04d1A223765fFd15f95167924` |
| Victim sink | Vault proxy `0x75a04A1FeE9e6f26385ab1287B20ebdCbdabe478` |
| Attacker | EOA `0xa3a64255…1a1d` / contract `0xEd4B3d46…499C` |
| Attack tx | `0x39328ea4377a8887d3f6ce91b2f4c6b19a851e2fc5163e2f83bbc2fc136d0c71` |
| Loss | **98,999,168,398 ShezUSD minted; ~$4.9M realized** |
| Bug class | Unprotected collateral `mint()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Shezmu_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Shezmu_exp" (rewrite)

Free-mint collateral token → deposit → borrow 100B ShezUSD → sell into pools for $4.9M.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-Shezmu_exp` forks Ethereum at block **20,794,864**:

- PoC: `type(uint128).max − 1` collateral minted; 98,999,168,398 ShezUSD minted; ~$4.9M realized (tx `0x39328ea4…0c71`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-owner-check`.
