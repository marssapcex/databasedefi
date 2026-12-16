# 2024-12 — MoonHacker Vault (Optimism): its AAVE V3 callback `executeOperation(...)` is `external` with **no access control**, decodes the `mToken` target and operation type straight from caller-supplied `params`, then `approve`/`repayBorrow`/`redeem`/`mint`/`borrow` against that target — a "do-anything-on-behalf-of-the-vault" primitive: REDEEM the real mUSDC position, then SUPPLY with an attacker stub to get an arbitrary `approve`: 109,386.69 USDC

**Incident summary:** **`MoonHacker`** (`0xD9B45e2c389b6Ad55dD3631AbC1de6F2D2229847`, Optimism, Solidity v0.8.27, optimizer disabled) is an owner-operated "smart leverage" helper vault wrapping Moonwell (a Compound-fork) positions behind AAVE V3 flash loans: `smartSupply`/`smartRedeem`/`smartRedeemAmount` (contracts_MoonHacker.sol:62-103) initiate `flashLoanSimple` with a `SmartOperation` (SUPPLY/REDEEM), target `mToken`, and amount encoded in params; `executeOperation` (106-159) is the callback. **The callback is `external` with no access control** — it never verifies the caller is the AAVE Pool nor that the flash-loan initiator is itself — and it `abi.decode`s the `mToken` target and operation type **directly from caller-supplied params**, then performs `approve` / `repayBorrow` / `redeem` / `mint` / `borrow` against that attacker-chosen target. Because anyone can call `executeOperation` with any params, it is a "do-anything-on-behalf-of-the-vault" primitive.

Attack (Optimism, block **129,697,250** (forked at block − 1), **December 23, 2024**, tx `0xd12016b25d7aef681ade3dc3c9d1a1cc12f35b2c99953ff0e0ee23a59454c4fe`; attacker EOA `0x36491840ebcf040413003df9fb65b6bc9a181f52`, contracts `0x4e258f1705822c2565d54ec8795d303fdf9f768e` and `0x3a6eaaf2…`):
1. **REDEEM branch** with `mToken = real mUSDC` (`0x8E08617b0d66359D73Aa11E11017834C29155525`): the attacker gives the vault enough USDC to repay its own Moonwell debt, the vault `repayBorrow`s, then `redeem`s its entire mUSDC collateral into USDC now sitting inside the vault;
2. **SUPPLY branch** with `mToken = attacker contract`: the vault calls `IERC20(USDC).approve(attacker, amount)` then `attacker.mint()` / `attacker.borrow()` (stubs returning 0 to satisfy the vault's `require(... == 0)` checks) — the vault has now approved the attacker, who `transferFrom`s it all out;
3. wrapped in a single AAVE V3 flash loan of **883,917.97 USDC** (premium 441.96 USDC); net **+109,386.69 USDC** in this tx; **~$318.9K** across the full campaign.

**Loss: ~$318.9K total (109,386.69 USDC PoC).** Bug class: **missing access control on an external flash-loan callback (`executeOperation`) + caller-controlled call targets**.

| Field | Value |
|---|---|
| Date | December 23, 2024 (block **129,697,250**) |
| Chain / block | Optimism |
| Vulnerable contract | `MoonHacker` `0xD9B45e2c389b6Ad55dD3631AbC1de6F2D2229847` (v0.8.27) |
| Victim asset | mUSDC `0x8E08617b0d66359D73Aa11E11017834C29155525` position |
| Attacker | EOA `0x36491840…1f52` / contracts `0x4e258f17…768e`, `0x3a6eaaf2…` |
| Attack tx | `0xd12016b25d7aef681ade3dc3c9d1a1cc12f35b2c99953ff0e0ee23a59454c4fe` |
| Loss | **+109,386.69 USDC (~$318.9K campaign)** |
| Bug class | Unauthenticated `executeOperation` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Moonhacker_exp* reproduction, 2024-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Moonhacker_exp" (rewrite)

Call `executeOperation` directly → REDEEM real mUSDC → SUPPLY with attacker stub → arbitrary `approve` → drain USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-Moonhacker_exp` forks Optimism at block **129,697,249**:

- PoC: 883,917.97 USDC AAVE flash (premium 441.96); **+109,386.694807 USDC** (tx `0xd12016b2…c4fe`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
