# 2024-01 — Barley Finance (`wBARL` WeightedIndex): its flash loan only requires `BARL.balanceOf(this) >= _balance` — satisfy it by **`bond()`-ing the borrowed BARL back in**, which mints fresh `wBARL` shares against the same tokens: 20 flash-loan→bond cycles inflate supply 20× against flat backing; `debond()` 91% of the BARL → 52.13 WETH

**Incident summary:** **`wBARL` / `WeightedIndex`** (`0x04c80Bb477890F3021F03B068238836Ee20aA0b8`, Solidity v0.7.6, opt 200) is a "podded" index token over **BARL** (`0x3e2324342bF5B8A1Dca42915f0489497203d640E`): `bond()` deposits BARL for wBARL shares (minus a 1% fee, WeightedIndex.sol:118-143), `debond()` burns shares for a pro-rata slice of the BARL held (145-171), and the contract offers a **permissionless flash loan** of its BARL balance for a flat 10-DAI fee. Its only safety check is `require(IERC20(_token).balanceOf(address(this)) >= _balance, 'FLASHAFTER')` (DecentralizedIndex.sol:250) — which the attacker satisfies **by bonding the flash-loaned BARL back into the contract**. Because `bond()` **mints new shares for the deposited amount**, the same BARL is counted twice: once as newly-minted shares, once as the restored flash balance.

Attack (Ethereum mainnet, block **19,106,654**, **Jan 28, 2024**, tx `0x995e880635f4a7462a420a58527023f946710167ea4c6c093d7d193062a33b01`; attacker EOA `0x7b3a6eff1c9925e509c2b01a389238c1fcc462b6`, contract `0x356e7481b957be0165d6751a49b4b7194aef18d5`):
1. repeats **20** flash-loan → `bond()` cycles in one tx, minting ≈**170.5M wBARL** while the real BARL backing stays flat at 8.61M;
2. now owns essentially 100% of the 20×-inflated share supply;
3. `debond()` redeems **91%** of the underlying BARL (7,876,244 of 8,611,951);
4. swaps via DAI to **52.13 WETH (~$130K)** — the savings of honest stakers.

**Loss: ~$130K (52.13 WETH).** Bug class: **re-entrancy / double-counting — flash-loaned collateral re-used as a `bond()` deposit, inflating share supply against fixed backing**.

| Field | Value |
|---|---|
| Date | Jan 28, 2024 (block **19,106,654**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `wBARL` / `WeightedIndex` `0x04c80Bb477890F3021F03B068238836Ee20aA0b8` (v0.7.6) |
| Underlying | BARL `0x3e2324342bF5B8A1Dca42915f0489497203d640E` |
| Attacker | EOA `0x7b3a6eff…62b6` / contract `0x356e7481…18d5` |
| Attack tx | `0x995e880635f4a7462a420a58527023f946710167ea4c6c093d7d193062a33b01` |
| Loss | **52.13 WETH (~$130K)** |
| Bug class | Flash-loan repayment satisfied by `bond()` mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BarleyFinance_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BarleyFinance_exp" (rewrite)

20× [flash BARL → bond] mints 170.5M wBARL vs 8.61M backing → debond 7,876,244 BARL → **52.13 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-BarleyFinance_exp` forks Ethereum at block **19,106,654**:

- PoC: WETH after **52.134**; BARL 7,876,244 of 8,611,951 redeemed (tx `0x995e8806…3b01`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/incorrect-state-transition`.
