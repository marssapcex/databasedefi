# 2024-07 — LI.FI Protocol (ETH): `GasZipFacet.depositToGasZipERC20()` is **public** and calls `LibSwap.swap()` **directly, skipping the `LibAllowList` `contractIsAllowed`/`selectorIsAllowed` gate** every other entry uses — attacker sets `callTo = USDT`, `callData = transferFrom(victim, attacker, bal)` and the Diamond is the victim's spender: 2,276,295.88 USDT from one victim; ~$10M total

**Incident summary:** LI.FI is a cross-chain bridge & DEX aggregator built on the **EIP-2535 Diamond** (`LiFiDiamond` `0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE`). Users grant the Diamond ERC-20 approvals, and the trust model rests on the Diamond only ever calling **allow-listed** DEX targets with **allow-listed** selectors. **`GasZipFacet`** (`0xf28A352377663cA134bd27B582b1a9A4dad7e534`, Solidity v0.8.17, optimizer 1,000,000) adds a function to swap ERC-20 into gas and deposit to gas.zip, but **`depositToGasZipERC20()` is a `public`, unguarded** function that forwards a fully attacker-controlled `LibSwap.SwapData` straight into `LibSwap.swap()` (GasZipFacet.sol:115-135). Inside `LibSwap.swap()`: `(bool success, bytes memory res) = _swap.callTo.call{value: nativeValue}(_swap.callData);` with **no allow-list check** on `callTo`, `approveTo`, or selector (LibSwap.sol:30-66) — the only guard is `isContract(callTo)`. Every *other* swap entry point routes `callTo` through `LibAllowList.contractIsAllowed(...)` + `selectorIsAllowed(...)` (SwapperV2.sol:242-249). `depositToGasZipERC20` was wired to call `LibSwap.swap()` directly, **skipping that gate**. Because the Diamond holds infinite ERC-20 approvals from countless users, the attacker sets `callTo = USDT` and `callData = transferFrom(victim, attacker, victimBalance)`; the Diamond — which *is* the spender on the victim's `approve` — executes the transfer.

Attack (Ethereum mainnet, block **20,318,962**, **July 16, 2024**, tx `0xd82fe84e63b1aa52e1ce540582ee0895ba4a71ec5e7a632a3faa1aff3e763873`; attacker EOA `0x8b3cb6bf982798fba233bca56749e22eec42dcf3`, contract `0x986aca5f2ca6b120f4361c519d7a49c5ac50c240`):
1. calls `depositToGasZipERC20` with a crafted `SwapData`: `callTo = USDT`, `callData = transferFrom(0xABE45eA636df7Ac90Fb7D8d8C74a081b169F92eF, attacker, balance)`;
2. the skip of the allow-list gate lets the Diamond perform the arbitrary call as the approved spender;
3. PoC: **2,276,295.880553 USDT (~$2.28M)** from a single approver; **~$10M** total across many wallets/tokens.

**Loss: ~$10M total ($2.28M in this PoC).** Bug class: **arbitrary external call (unvalidated `callTo`/`callData`) → approval drain**.

| Field | Value |
|---|---|
| Date | July 16, 2024 (block **20,318,962**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `GasZipFacet` `0xf28A352377663cA134bd27B582b1a9A4dad7e534` (v0.8.17) |
| Entry proxy | `LiFiDiamond` `0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE` |
| Victim (PoC) | `0xABE45eA636df7Ac90Fb7D8d8C74a081b169F92eF` |
| Attacker | EOA `0x8b3cb6bf…dcf3` / contract `0x986aca5f…c240` |
| Attack tx | `0xd82fe84e63b1aa52e1ce540582ee0895ba4a71ec5e7a632a3faa1aff3e763873` |
| Loss | **2,276,295.88 USDT (PoC); ~$10M total** |
| Bug class | Missing allow-list in public facet |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Lifiprotocol_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Lifiprotocol_exp" (rewrite)

`depositToGasZipERC20` → `LibSwap.swap` without allow-list → `USDT.transferFrom(victim, …)` via Diamond approval.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-Lifiprotocol_exp` forks Ethereum at block **20,318,962**:

- PoC: **2,276,295.880553 USDT** from `0xABE45eA6…92eF` (tx `0xd82fe84e…3873`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
