# 2024-02 — Swarm Markets `XToken`: the deployed `mint()` and `burnFrom()` have **no modifier at all** — the NatSpec promises `WRAPPER_ROLE` but the code calls `_mint`/`_burn` directly — so anyone mints unbacked xDAI/xUSDC and `XTokenWrapper.unwrap()` pays out real collateral from its reserves: 7,729.32 DAI + 3.516232 USDC

**Incident summary:** Swarm Markets wraps real ERC20 collateral (DAI, USDC) into 1:1 "xTokens" through **`XTokenWrapper`** (`0x2b9dc65253c035Eb21778cB3898eab5A0AdA0cCe`, v0.7.4, optimizer 1 run), the sole intended minter: `wrap()` pulls in the underlying and mints xTokens; `unwrap()` burns xTokens and returns the underlying. The xToken's `mint`/`burnFrom` are documented as `onlyWrapper`-gated — but the deployed **`XToken`** (`0xD08E245Fdb3f1504aea4056e2C71615DA7001440` xSMT-DAI and sibling, v0.7.0, optimizer off) **ships those two functions with no modifier at all** (XToken.sol:1478 and :1497): the NatSpec promises "the caller must have WRAPPER_ROLE", yet the code calls `_mint`/`_burn` with zero authorization check. **Anyone can mint arbitrary xTokens for free.** The collateral then falls out trivially because `XTokenWrapper.unwrap()` (:122) does **not** verify the caller's xTokens were backed by a real prior `wrap()` — it burns whatever it is told and pays the underlying from the wrapper's own balance.

Attack (Ethereum mainnet, fork at **19,286,456** (tx in block 19,286,457), **Feb 2024**, tx `0xa4d7ee2ddb9db06961a17e2a5ae71743a266bcb720be138670f4a10e8dfc13e9`; attacker EOA `0x38f68f119243adbca187e1ef64344ed475a8c69c`, contract `0x3aa228a80f50763045bdfc45012da124bd0a6809`):
1. **mints** unbacked xDAI/xUSDC to itself, exactly equal to the DAI/USDC sitting in the wrapper (read live with `balanceOf(wrapper)`);
2. **unwraps** them — the wrapper burns the fake xTokens and hands over **all** of its real DAI and USDC;
3. no flash loan, no price manipulation, no capital.

**Loss: ~$7,733 — 7,729.32 DAI + 3.516232 USDC.** Bug class: **broken access control — mint/burn entry points missing their `onlyWrapper` modifier**.

| Field | Value |
|---|---|
| Date | Feb 2024 (fork **19,286,456**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `XToken` `0xD08E245Fdb3f1504aea4056e2C71615DA7001440` (v0.7.0) |
| Drained vault | `XTokenWrapper` `0x2b9dc65253c035Eb21778cB3898eab5A0AdA0cCe` |
| Attacker | EOA `0x38f68f11…c69c` / contract `0x3aa228a8…6809` |
| Attack tx | `0xa4d7ee2ddb9db06961a17e2a5ae71743a266bcb720be138670f4a10e8dfc13e9` |
| Loss | **7,729.32 DAI + 3.52 USDC** |
| Bug class | Missing `onlyWrapper` modifier |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SwarmMarkets_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SwarmMarkets_exp" (rewrite)

Free `XToken.mint()` → `unwrap()` → drain wrapper's real DAI + USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-SwarmMarkets_exp` forks Ethereum at block **19,286,456**:

- PoC: 7,729.32 DAI + 3.516232 USDC (tx `0xa4d7ee2d…13e9`).
- Registry notes: classes `vuln/access-control/missing-modifier`.
