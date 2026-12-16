# 2024-01 — Peapods Finance (`ppPP`): `flash()` lends the pod's own PEAS and only checks `PEAS.balanceOf(this) >= _balance` afterwards — inside the callback call `bond()`, which **mints ppPP first and then pulls the borrowed PEAS in**: the same tokens repay the loan *and* count as a deposit; 20 loops mint ~12,876 ppPP (supply 650 → 20×), `debond()` the PEAS, swap: 0.1256 WETH

**Incident summary:** **`WeightedIndex`** (Peapods pod "ppPP", `0xdbB20A979a92ccCcE15229e41c9B082D5b5d7E31`, Solidity v0.7.6, opt 200) derives `DecentralizedIndex` and exposes a **fee-only flash loan of its own underlying index asset** — `flash()` (contracts_DecentralizedIndex.sol:235-252): it sends out the pod's **PEAS** (`0x02f92800F57BCD74066F5709F1Daa1A4302Df875`), invokes the borrower's `callback`, then requires only `IERC20(_token).balanceOf(address(this)) >= _balance` ('FLASHAFTER'). Inside the callback the attacker calls `bond()` (contracts_WeightedIndex.sol:114-139) with the exact PEAS it just borrowed: `bond()` **mints index tokens first** (`_mint(msg.sender, _tokensMinted - _feeTokens)`) and **then** pulls the PEAS in via `_transferAndValidate` → `safeTransferFrom`. Step 2 both **repays the flash loan** (restores the pod's balance) and **counts as a real bond deposit** (the attacker keeps freshly minted ppPP) — the same tokens do double duty.

Attack (Ethereum mainnet, fork at **19,109,652** (one block before 19,109,653), January 2024, tx `0x95c1604789c93f41940a7fd9eca11276975a9a65d250b89a247736287dbd2b7e`; attacker `0xbed4fbf7c3e36727ccdab4c6706c3c0e17b10397`):
1. loops flash → bond **20 times** on the pod's single ~**650 PEAS** balance, paying only the flat **10 DAI** fee per loop, minting ~**12,876 ppPP** for nothing (supply inflated ~20×);
2. `debond()`s the inflated ppPP to drain PEAS, swaps the PEAS out via Uni V3 → **0.1256 WETH** + dust (~$1K);
3. damage: PEAS backing siphoned, every honest ppPP holder's redemption value diluted.

**Loss: ~$1K (PoC +0.1256 WETH); supply inflated 20×.** Bug class: **re-entrancy-style accounting flaw — flash-loaned asset re-used as bond collateral; flash post-check satisfied by the bond's own deposit**.

| Field | Value |
|---|---|
| Date | January 2024 (fork at **19,109,652**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `WeightedIndex` (ppPP) `0xdbB20A979a92ccCcE15229e41c9B082D5b5d7E31` (v0.7.6, opt 200) |
| Underlying | PEAS `0x02f92800F57BCD74066F5709F1Daa1A4302Df875` |
| Attacker | `0xbed4fbf7c3e36727ccdab4c6706c3c0e17b10397` |
| Attack tx | `0x95c1604789c93f41940a7fd9eca11276975a9a65d250b89a247736287dbd2b7e` |
| Loss | **~$1K (+0.1256 WETH)** |
| Bug class | `flash()` post-check satisfied by `bond()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PeapodsFinance_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "PeapodsFinance_exp" (rewrite)

20× [flash PEAS → bond] mints 12,876 ppPP → debond → **0.1256 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-PeapodsFinance_exp` forks Ethereum at block **19,109,652**:

- PoC: ppPP supply 650 → 12,876; net **0.1256 WETH** + dust (tx `0x95c16047…2b7e`).
- Registry notes: classes `vuln/reentrancy/cross-function · vuln/logic/incorrect-order-of-operations`.
