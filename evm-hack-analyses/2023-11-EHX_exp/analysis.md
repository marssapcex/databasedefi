# 2023-11 — EHX (Eterna): a 25% fee-on-transfer token whose Pancake pair is **not** fee-exempt — in a 2,000-iteration loop transfer EHX directly to the pair then `pair.skim(attacker)` it back; the pair tracks its reserve off `balanceOf` while the fee vanishes into the token contract, de-syncing the AMM in the attacker's favor: 1.909 WBNB

**Incident summary:** **`Eterna` (EHX)** (`0xe1747a23C44f445062078e3C528c9F4c28C50a51`, Solidity v0.8.0; DODO pool v0.6.9) is a fee-on-transfer token: **every** transfer between non-excluded accounts skims **25%** of the amount into the token contract itself (`marketingFee=60, devFee=60, stakingFee=60, liquidityFee=70` → `totalFees = 250` bps, lines 888-893; the routing at 1131-1144 sends 75% on and keeps 25%). The PancakeSwap pair (`0x3407c5398256cc242a7a22c373D9F252BaB37458`) is **not excluded** from the fee. A PancakePair trusts raw `balanceOf` in two low-level functions — `skim` pays `balance − reserve` to anyone (PancakePair.sol:482-488) and `sync` overwrites reserves with balances (491-493); neither enforces `x·y ≥ k`. Each donate-and-skim cycle pushes the pair's tracked EHX reserve down while the attacker keeps cycling the tokens.

Attack (BSC, block **33,503,911**, **14 November 2023**, tx `0x8b528372b743b4b8c4eb0904c96529482653187c19e13afaa22f3ba4e08fbfbb`; attacker EOA `0xddaaedcf226729def824cc5c14382c5980844d1f`, contract `0x9d0d28f7b9a9e6d55abb9e41a87df133f316c68c`):
1. flash-borrows **5.589 WBNB** from DODO's `DPPOracle`;
2. buys a large EHX position through the router (normal K-safe swap);
3. **2,000-iteration loop**: transfer a slice of EHX directly to the pair, then `pair.skim(attacker)` to pull it back — the reserve de-syncs in the attacker's favor;
4. sells the EHX stack back to WBNB at the distorted price; repays the flash loan → net **+1.909089115730585116 WBNB** (project did not quantify the loss).

**Loss: unclear; PoC nets +1.909 WBNB.** Bug class: **deflationary/fee-on-transfer token incompatible with Uniswap-V2 `skim`/`sync` (K-invariant bypass via direct reserve inflation + skim)**.

| Field | Value |
|---|---|
| Date | Nov 14, 2023 (block **33,503,911**) |
| Chain / block | BSC |
| Vulnerable contract | `Eterna` (EHX) `0xe1747a23C44f445062078e3C528c9F4c28C50a51` (v0.8.0) |
| Victim pool | EHX/WBNB pair `0x3407c5398256cc242a7a22c373D9F252BaB37458` |
| Attacker | EOA `0xddaaedcf…4d1f` / contract `0x9d0d28f7…c68c` |
| Attack tx | `0x8b528372b743b4b8c4eb0904c96529482653187c19e13afaa22f3ba4e08fbfbb` |
| Loss | **+1.909 WBNB** |
| Bug class | 25% fee token + skim/sync loop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *EHX_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EHX_exp" (rewrite)

2,000× [transfer to pair → `skim(attacker)`] drains the tracked reserve → sell → **+1.909089 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-EHX_exp` forks BSC at block **33,503,911**:

- PoC: DODO flash 5.589 WBNB; net **+1.909089115730585116** (tx `0x8b528372…bfbb`).
- Registry notes: classes `vuln/defi/slippage · vuln/oracle/spot-price`.
