# 2023-11 — AI SPACE (AIS): every pair-touching transfer bumps `PendingMint` by 4–8% with zero backing, `setSwapPairs()` lost its `onlyOwner` (commented out), and `harvestMarket()` mints the delta to a "MarketVault" that exposes a permissionless `setAdmin()` — 100 skim round-trips → 1,543,728 AIS minted and stolen: 60,686.88 USDT

**Incident summary:** **`AISPACE` (AIS)** (`0x6844Ef18012A383c14E9a76a93602616EE9d6132`, Solidity v0.8.20, opt 200) bolts a "market reward" mint onto an OZ-5 ERC20 (Burnable/Pausable/Ownable). Every transfer touching a registered pair bumps a global counter **`PendingMint` by 4–8% of the transferred amount** (lines 973-998); a separate **permissionless** `harvestMarket()` mints `PendingMint − MintPosition` **brand-new AIS** to `MarketAddress` (968-972). Two flaws: **`setSwapPairs(address)` lost its `onlyOwner`** — the modifier is commented out (`//onlyOwner`, lines 949-951) — so anyone can register any address as a "pair"; and `PendingMint` accrues with no backing, so zero-net round-trips (including via `pair.skim()`) pump it arbitrarily. The vault `0xFFAc2Ed69D61CF4a92347dCd394D36E32443D9d7` itself exposes a **permissionless `setAdmin()`** plus admin-only `transferToken()`.

Attack (BSC, block **33,916,687** (PoC fork), November 2023, tx `0x0be817b6a522a111e06293435c233dab6576d7437d0e148b45efcf7ab8a10de0` — frontrunner `0x7cb74265…8891` / `0x15ffd1d0…b5bc`; attacker EOA `0x84f37F6c…329D`, contract `0xf6f60b0e83d9837c1f247c575c8583b1d085d351`; AIS/USDT pair `0x1219F2699893BD05FE03559aA78e0923559CF0cf`; PancakeV3 USDT flash 3,000,000):
1. **buys 142,406 AIS** from the pair with the flash-loaned 3M USDT;
2. **pumps `PendingMint`** — 100 rounds of `transfer(pair, 128,165 AIS)` + `pair.skim(self)` at **zero net AIS cost**;
3. **`harvestMarket()`** mints **1,543,728 AIS** to the vault;
4. **steals the mint** — `vault.setAdmin(self)`, then `vault.transferToken(AIS, self, 90% = 1,389,357 AIS)`;
5. dumps into the pool → final 60,713.39, logged profit **60,686.88 USDT (~$60.7K)**.

**Loss: ~$60.7K (60,686.88 USDT).** Bug class: **permissionless mint-accounting inflation + missing access control on `setSwapPairs`/`setAdmin`**.

| Field | Value |
|---|---|
| Date | Nov 2023 (block **33,916,687**) |
| Chain / block | BSC |
| Vulnerable contract | `AISPACE` `0x6844Ef18012A383c14E9a76a93602616EE9d6132` (v0.8.20, opt 200) |
| Secondary | MarketVault `0xFFAc2Ed69D61CF4a92347dCd394D36E32443D9d7` |
| Victim pool | AIS/USDT pair `0x1219F2699893BD05FE03559aA78e0923559CF0cf` |
| Attacker | EOA `0x84f37F6c…329D` / contract `0xf6f60b0e…d351` |
| Attack tx | `0x0be817b6a522a111e06293435c233dab6576d7437d0e148b45efcf7ab8a10de0` |
| Loss | **+60,686.88 USDT (~$60.7K)** |
| Bug class | `PendingMint` skim inflation + vault `setAdmin` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AIS_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AIS_exp" (rewrite)

100× transfer+skim → `harvestMarket()` mints 1,543,728 AIS → `setAdmin` + `transferToken` 1,389,357 AIS → **60,686.88 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-AIS_exp` forks BSC at block **33,916,687**:

- PoC: final 60,713.39; logged profit **60,686.88** (tx `0x0be817b6…0de0`).
- Registry notes: classes `vuln/access-control/missing-modifier · vuln/arithmetic/overflow`.
