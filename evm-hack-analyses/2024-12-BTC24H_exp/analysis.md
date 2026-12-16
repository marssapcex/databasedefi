# 2024-12 — BTC24H `Lock` (Polygon): `claim()` has only `onlyOnOrAfter(releaseDate)` and `!claims.claimed` — **no owner/beneficiary check and no per-address mapping** (single global `Claim` struct) — and does `token.safeTransfer(msg.sender, claimAmount)`: whoever calls first takes the whole 110,000 BTC24H lock: 4,953.03 USDT + 0.7643 WBTC (~$85.7K)

**Incident summary:** **`Lock`** (`0x968e1c984A431F3D0299563F15d48C395f70F719`, Polygon, Solidity v0.8.28, optimizer disabled) is a minimal single-claim vesting escrow: `deposit()` (contracts_Lock.sol:35-49) pulls a hard-coded 110,000 × 1 ether of **BTC24H** (`0xea4b5C48a664501691B2ECB407938ee92D389a6f`, vanilla ERC20, 21M supply) and records `Claim{ amount: 110000 ether, releaseDate: 1734220800 (Dec 15, 2024), claimed: false }` in a **single global struct** `Claim private claims;` (line 18). Its release function (51-57) is `function claim() external onlyOnOrAfter(claims.releaseDate) { require(!claims.claimed, 'Already claimed'); claims.claimed = true; uint256 claimAmount = claims.amount; token.safeTransfer(msg.sender, claimAmount); }` — **no `onlyOwner`/beneficiary check** and **no per-address claim mapping**. The only gates are "after the release date" (passed) and "not claimed yet" (it hadn't) — so **anyone** calling `claim()` first walked off with the entire **110,000 BTC24H**.

Attack (Polygon, block **65,560,669**, **Dec 16, 2024**, tx `0x554c9e4067e3bc0201ba06fc2cfeeacd178d7dd9c69f9b211bc661bb11296fde`; attacker EOA `0xDE0A99Fb39E78eFd3529e31D78434f7645601163`, contract `0x3cb2452c615007b9ef94d5814765eb48b71ae520`):
1. calls `Lock.claim()` → receives **110,000 BTC24H** for free;
2. sells **10,000 BTC24H** into the thin BTC24H/USDT V3 pool (`0xd06cD277CD01A630dcB8C7D678529d8a4111A02A`) → **4,953.03 USDT** (≈91% of the pool's USDT);
3. sells **100,000 BTC24H** into the thin BTC24H/WBTC V3 pool → **0.76433345 WBTC** (≈90% of its WBTC);
4. net ≈ **$85.7K** for gas only; ~10,437 BTC24H left in the contract.

**Loss: ~$85.7K.** Bug class: **missing access control + missing per-beneficiary accounting on a vesting/lock withdrawal**.

| Field | Value |
|---|---|
| Date | Dec 16, 2024 (block **65,560,669**) |
| Chain / block | Polygon |
| Vulnerable contract | `Lock` `0x968e1c984A431F3D0299563F15d48C395f70F719` (v0.8.28) |
| Token | BTC24H `0xea4b5C48a664501691B2ECB407938ee92D389a6f` |
| Drained via | BTC24H/USDT V3 pool `0xd06cD277CD01A630dcB8C7D678529d8a4111A02A` |
| Attacker | EOA `0xDE0A99Fb…1163` / contract `0x3cb2452c…a520` |
| Attack tx | `0x554c9e4067e3bc0201ba06fc2cfeeacd178d7dd9c69f9b211bc661bb11296fde` |
| Loss | **4,953.03 USDT + 0.7643 WBTC (~$85.7K)** |
| Bug class | Permissionless `claim()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BTC24H_exp* reproduction, 2024-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BTC24H_exp" (rewrite)

Anyone calls `claim()` after releaseDate → 110,000 BTC24H → dump into two thin V3 pools.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-BTC24H_exp` forks Polygon at block **65,560,669**:

- PoC: 110,000 BTC24H claimed; **4,953.03 USDT + 0.76433345 WBTC** (tx `0x554c9e40…6fde`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
