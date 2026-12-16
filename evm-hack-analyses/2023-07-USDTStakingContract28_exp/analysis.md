# 2023-07 — USDTStakingContract28: a **public** `tokenAllowAll(asset, allowee)` grants `type(uint256).max` allowance to any address — self-approve the contract's own USDT, then `transferFrom` the whole balance: 20,999.92 USDT

**Incident summary:** **`USDTStakingContract28`** (`0x800cfD4A2ba8CE93eA2cc814Fce26c3635169017`) is a fixed-term USDT staking product (`deposit`/`withdraw`/`claimInterestForDeposit`, owner-only `transferAllFunds`). It exposes a **`public`** helper, **`tokenAllowAll(address asset, address allowee)`**, that lets **anyone** make the contract grant a `type(uint256).max` ERC-20 allowance, for any token, to any address — no `onlyOwner`, no caller check, no restriction on `allowee`.

Attack (Ethereum mainnet, fork block **17,696,562**, ~15 July 2023, tx `0xfc872bf5ca8f04b18b82041ec563e4abf2e31e1fc27d1ea5dee39bc8a79d2d06`; attacker EOA `0x000000915f1b10b0ef5c4efe696ab65f13f36e74`, contract `0xb754ebdba9b009113b4cf445a7cb0fc9227648ad`; reference @DecurityHQ thread):
1. calls `Stake.tokenAllowAll(USDT, attackerContract)` — infinite USDT allowance over the contract's own balance;
2. calls `USDT.transferFrom(Stake, beneficiary, Stake.balanceOf())` — pulls the entire **20,999.916289 USDT** in one transaction; no flash loan, no manipulation.

**Loss: ~$21,000 (20,999.92 USDT).** Bug class: **missing access control — a permissionless function that makes the contract approve an arbitrary spender over its own funds**.

| Field | Value |
|---|---|
| Date | ~July 15, 2023 (fork block **17,696,562**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `USDTStakingContract28` `0x800cfD4A2ba8CE93eA2cc814Fce26c3635169017` (`tokenAllowAll`) |
| Victim asset | USDT `0xdAC17F958D2ee523a2206206994597C13D831ec7` held by the contract |
| Attacker | EOA `0x000000915f…6e74` / contract `0xb754ebdb…48ad` |
| Attack tx | `0xfc872bf5ca8f04b18b82041ec563e4abf2e31e1fc27d1ea5dee39bc8a79d2d06` |
| Loss | **+20,999.916289 USDT (~$21K)** |
| Bug class | Permissionless `tokenAllowAll()` self-approval |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *USDTStakingContract28_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (@DecurityHQ)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "USDTStakingContract28_exp" (rewrite)

`tokenAllowAll(USDT, attacker)` → `USDT.transferFrom(stake, beneficiary, balance)` → **20,999.916289 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-USDTStakingContract28_exp` forks Ethereum at block **17,696,562**:

- PoC: 100% of the contract's **20,999.916289 USDT** (tx `0xfc872bf5…2d06`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
