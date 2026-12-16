# 2023-11 — TheStandard.io `SmartVaultV2`: the convenience `swap()` executes with `amountOutMinimum = 0` and lets the caller route through **any** V3 fee-tier pool — create a skewed WBTC/PAXG pool, mint 290,000 EUROs against 10 WBTC honestly, then swap the collateral through your own pool for ~99.99 PAXG (~$200) and recollect 9.92 WBTC: ~$290K

**Incident summary:** The Standard is a EUR-pegged CDP; users mint a per-user **SmartVaultV2** (via `SmartVaultManagerV2` proxy `0xba169cceCCF7aC51dA223e04654Cf16ef41A68CC`, impl `0x7c1acd1a…543d`), deposit collateral (WBTC, WETH/ETH, ARB, LINK, PAXG) and mint **EUROs** (`0x643b3498…40E9`). Minting values collateral via Chainlink (`TokenManager` `0x33c5A816…32a0`) at a 110% collateral ratio — sound. The **`swap()` convenience** is not: it swaps one collateral asset for another with the vault's own tokens but passes **`amountOutMinimum = 0`** to the V3 router (trace line 4855) and computes no fair minimum from its own Chainlink feeds; worse, it routes through **any fee-tier pool that exists for the pair**, including one the attacker just created.

Attack (Arbitrum, block **147,817,765**, **Nov 6, 2023**, tx `0x51293c1155a1d33d8fc9389721362044c3a67e0ac732b3a6ec7661d47b03df9f`; attacker EOA `0x09ed480feaf4cbc363481717e04e2c394ab326b4`; PoC contract `0xb589d4a36ef8766d44c9785131413a049d51dbc0`; WBTC/WETH V3 flash of 10 WBTC):
1. creates a brand-new WBTC/PAXG 0.3% V3 pool (`0x29046f8f…5b8d`) at a deliberately skewed price, seeded with 10 sats WBTC + 100 PAXG;
2. opens a SmartVault, deposits **10 WBTC**, mints **290,000 EUROs** (honestly collateralized: 10 WBTC ≈ $350,103 vs 290k EUROs ≈ $311k);
3. calls vault `swap(WBTC → PAXG, 10 WBTC)` → vault approves router and does `exactInputSingle(..., amountOutMinimum: 0)` against the attacker's pool: hands over **9.95 WBTC**, receives **~99.99 PAXG** (~$200) — a ~99.9% loss it never checks;
4. `decreaseLiquidity` + `collect` its LP → **9.92 WBTC** back, plus the **290,000 EUROs**;
5. repays the 10 WBTC loan; converts 10k EUROs → ~10,435 USDC → ends with **280,000 EUROs + 8,512.23 USDC (~$290K)**.

**Loss: ~$290K.** Bug class: **missing slippage/output validation (`amountOutMinimum = 0`) on a vault-owned swap routed through a caller-chosen manipulable pool — collateral drain**.

| Field | Value |
|---|---|
| Date | Nov 6, 2023 (block **147,817,765**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `SmartVaultV2` via `SmartVaultManagerV2` `0xba169cce…68CC` (impl `0x7c1acd1a…543d`) |
| Stablecoin | `EUROs` `0x643b34980E635719C15a2D4ce69571a258F940E9` |
| Fake pool | WBTC/PAXG V3 `0x29046f8f…5b8d` |
| Attacker | EOA `0x09ed480f…26b4` / contract `0xb589d4a3…dbc0` |
| Attack tx | `0x51293c1155a1d33d8fc9389721362044c3a67e0ac732b3a6ec7661d47b03df9f` |
| Loss | **~$290K (280,000 EUROs + 8,512.23 USDC)** |
| Bug class | `swap()` amountOutMinimum = 0 via attacker pool |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TheStandard_io_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TheStandard_io_exp" (rewrite)

Skewed WBTC/PAXG pool → honest 290k EUROs mint → `swap` with 0 min-out → 9.95 WBTC for 99.99 PAXG → **~$290K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-TheStandard_io_exp` forks Arbitrum at block **147,817,765**:

- PoC: final **280,000 EUROs + 8,512.23 USDC** (tx `0x51293c11…df9f`).
- Registry notes: classes `vuln/defi/slippage · vuln/oracle/price-manipulation`.
