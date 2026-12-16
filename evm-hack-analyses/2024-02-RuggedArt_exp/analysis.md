# 2024-02 — RuggedArt `RuggedMarket`: `targetedPurchase` checks "enough RUGGED arrived" by the **contract's own balance delta** across an **attacker-supplied swap** — point the Universal Router call back into your contract and re-enter `stake()`: your own staked RUGGED satisfies the delta check, you get 20 NFTs for 1 wei of ETH, then `unstake()`: 18.016 RUGGED free → 1.024 WETH

**Incident summary:** **`RuggedMarket`** (impl `0x85495e3b410b4bd395ef25b2d7a76e7e3ea9304c`, UUPS, Solidity v0.8.20, opt 1) is a staking + NFT marketplace for the ERC-404 token **`Rugged`** (`0xbE33F57f41a20b2f00DEc91DcC1169597f36221F`, v0.8.22; every whole unit `1 ether` of ERC20 backed by one NFT, boundary crossing auto-mints/burns, src_Rugged.sol:333-369; ids ≤ 10,000 are NFT ids, larger values ERC20 amounts, 246-295). **`targetedPurchase(tokenIds, swapParam)`** (src_Market.sol:277-289) is meant to take the caller's ETH, swap it for RUGGED via the Uniswap Universal Router, and only if enough RUGGED arrived hand out the NFTs — enforcing that by measuring `ruggedToken.balanceOf(address(this))` **before and after** the external `_executeSwap(swapParam)`, requiring `totalAmount >= _tokenIds.length * 1.1 ether`. The flaw: `_executeSwap` calls into the **Universal Router with attacker-supplied commands/inputs**.

Attack (Ethereum mainnet, fork `19,262,234 − 1`, **Feb 19, 2024**, tx `0x5a63da39b5b83fccdd825fed0226f330f802e995b8e49e19fbdd246876c67e1f`; attacker EOA `0x9733303117504c146a4e22261f2685ddb79780ef`, contract `0x9bb0ca1e54025232e18f3874f972a851a910e9cb`; RUGGED/WETH Uni V3 pool `0x99147452078fa5C6642D3E5F7efD51113A9527a5`):
1. points `_executeSwap` back into its own contract, which re-enters `RuggedMarket` via **`stake()`** — pulling the attacker's RUGGED into the contract and bumping `afterSwapBalance`, so the balance-delta check is satisfied **by the attacker's own staked deposit, not a real purchase**;
2. receives 20 NFTs (20 RUGGED of value) for **1 wei of ETH**, then immediately `unstake()`s the same RUGGED back out;
3. with a single 22-RUGGED flash loan walks away with **18.0164 RUGGED** free (20 free NFTs + staking-reward bonus − flash fee), dumps into the pool → **+1.0238 WETH (~$3.5K)**.

**Loss: ~1.024 WETH.** Bug class: **reentrancy + balance-delta accounting confusion (a "free purchase" via self-funded balance check)**.

| Field | Value |
|---|---|
| Date | Feb 19, 2024 (block **19,262,234**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `RuggedMarket` `0x85495e3b410b4bd395ef25b2d7a76e7e3ea9304c` (v0.8.20) |
| Token (ERC-404) | `Rugged` `0xbE33F57f41a20b2f00DEc91DcC1169597f36221F` (v0.8.22) |
| Victim pool | RUGGED/WETH Uni V3 `0x99147452078fa5C6642D3E5F7efD51113A9527a5` |
| Attacker | EOA `0x97333031…80ef` / contract `0x9bb0ca1e…e9cb` |
| Attack tx | `0x5a63da39b5b83fccdd825fed0226f330f802e995b8e49e19fbdd246876c67e1f` |
| Loss | **+1.0238 WETH** |
| Bug class | Self-stake satisfies balance-delta check |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RuggedArt_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RuggedArt_exp" (rewrite)

`targetedPurchase` → attacker "swap" reenters `stake()` → delta passes → 20 NFTs for 1 wei → **+1.0238 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-RuggedArt_exp` forks Ethereum at block **19,262,234**:

- PoC: +18.0164 RUGGED free; net **+1.0238 WETH** (tx `0x5a63da39…7e1f`).
- Registry notes: classes `vuln/reentrancy/single-function`.
