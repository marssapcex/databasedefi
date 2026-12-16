# 2023-07 — Carson: a fee-on-transfer/reflection token on a **custom** pair that doesn't reconcile the tax — 1,500,000 BUSDT into a pool with only 143,796 BUSDT skews the price 130× (0.34 → 44.7), then 50 drip-sells of 5,000 Carson each drain the real LP: +100,677.05 BUSDT

**Incident summary:** **`Carson`** (`0x0aCD5019EdC8ff765517e2e691C5EeF6f9c08830`, closed-source) is a reflection/fee-on-transfer token (≈7% tax split to reward stakers, dead, marketing) paired against BUSDT in a **custom (non-standard) AMM pair** `0xe0A3e0f7E4C789747eB29A212Ea915a7a1E1AC69` — not a vanilla PancakeSwap pair — whose swap accounting does not safely reconcile the token's transfer tax, so the constant-product price can be skewed cheaply and milked with dust-sized sells.

Attack (BSC, block **30,306,324**, late July 2023, tx `0x37d921a6bb0ecdd8f1ec918d795f9c354727a3ff6b0dba98a512fceb9662a3ac`; attacker EOA `0x25bcbbb92c2ae9d0c6f4db814e46fd5c632e2bd3`, contract `0x9cffc95e742d22c1446a3d22e656bb23835a38ac`; ~1.74M BUSDT of free DODO DPP/DPPOracle flash loans, five nested pools):
1. **buys big**: swaps **1,500,000 BUSDT → 382,574 Carson** — pool BUSDT reserve was only **143,796**, so BUSDT side inflates to **1,643,796** and Carson shrinks **419,360 → 36,785**; marginal price jumps **0.34 → 44.7 BUSDT/Carson (~130×)**, leaving the pool very thin on the Carson side;
2. **drips sells back**: 50 fixed chunks of `5,000` Carson (pair receives 4,650 after 7% tax), then dumps the remainder — with Carson tiny and BUSDT huge, each small sell extracts a large slice of BUSDT, and fee mechanics make the round trip net-positive;
3. repays the flash loans; **+100,677.05 BUSDT** out of real LP funds (pool BUSDT 1,643,796 → 43,119).

**Loss: ~$100,677 (100,677.05 BUSDT).** Bug class: **AMM price-skew via fee-on-transfer accounting; small-input drain of a thinned reserve through a non-standard pair**.

| Field | Value |
|---|---|
| Date | late July 2023 (block **30,306,324**) |
| Chain / block | BSC |
| Vulnerable contract | `Carson` `0x0aCD5019EdC8ff765517e2e691C5EeF6f9c08830` + custom pair `0xe0A3e0f7E4C789747eB29A212Ea915a7a1E1AC69` |
| Capital source | 5 nested DODO DPP/DPPOracle pools (v0.6.9) |
| Attacker | EOA `0x25bcbbb9…2bd3` / contract `0x9cffc95e…38ac` |
| Attack tx | `0x37d921a6bb0ecdd8f1ec918d795f9c354727a3ff6b0dba98a512fceb9662a3ac` |
| Loss | **+100,677.05 BUSDT (~$100.7K)** |
| Bug class | Fee-on-transfer tax skew on custom pair |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Carson_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Carson_exp" (rewrite)

1.5M BUSDT buy vs 143,796 reserve → 130× skew; 50× 5,000 Carson drips → **+100,677.05 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Carson_exp` forks BSC at block **30,306,324**:

- PoC: 1.74M BUSDT DODO flash → 1.5M buy → 50 drip sells → **+100,677.05 BUSDT** (tx `0x37d921a6…a3ac`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/defi/slippage`.
