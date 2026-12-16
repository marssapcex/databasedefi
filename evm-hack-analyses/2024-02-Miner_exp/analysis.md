# 2024-02 — MINER (ERC-X, mainnet): ERC-404 fractional transfers produce an **asymmetric NFT mint/burn** — the mint side is skipped for whitelisted addresses (the LP pool is auto-whitelisted) and fractional (<1e18) transfers repeatedly nudge a balance across the same boundary so more NFTs (= whole-token value) are minted than burned — 2,000 iteration loop inside a Uni V3 swap callback pays `IIA` with conjured units: 27.078 WETH

**Incident summary:** **`MINER` / `ERC_X`** (`0xE77EC1bF3A5C95bFe3be7BDbACfe3ac1c7E454CD`, Solidity v0.8.24, opt 100,000) is an "ERC-X" hybrid — one contract implementing ERC-1155, `IERCX` and IERC20Metadata (ERC_X.sol:1062); every `tokensPerNFT = 1e18` units corresponds to one NFT, auto-minted/burned as balances cross boundaries inside `_update()` (1940-1979). The boundary accounting is **asymmetric and order-dependent**: on a single `transfer`, sender NFTs are burned based on whole-token boundaries crossed *downward*, receiver NFTs minted based on boundaries crossed *upward* — the two sides are computed independently, **the mint side is skipped entirely for whitelisted addresses** (the LP pool is auto-whitelisted), and *fractional* transfers (`< 1e18`) let an attacker repeatedly nudge a balance across the same boundary so **more NFTs are minted than ever burned**.

Attack (Ethereum mainnet, fork at **19,226,507** (19,226,508 − 1), **Feb 2024**, tx `0x75e3aeb00df69882a1b15d424e5e642650326ca3b923d7fd1922d57c51bc2c78`; attacker EOA `0xea75AeC151f968b8De3789CA201a2a3a7FaeEFbA`, contract `0xbFF51c9c3D50d6168dFEF72133f5dbda453eBf29`; MINER/WETH Uni V3 pool `0x732276168b421D4792E743711E1A48172EA574a2`):
1. V3's `swap()` pays the output token **before** the swap callback and only checks at the end that the pool's input balance rose by the owed amount (the `IIA` invariant, UniswapV3Pool.sol:781-783);
2. inside that callback the attacker runs a **2,000-iteration loop** of fractional `0.5e18` MINER transfers that (a) deposit enough MINER into the pool to satisfy `IIA` while (b) farming extra NFTs/token units out of the mint/burn asymmetry;
3. walks away with the WETH the pool already paid out: **+27.0779940952694085 WETH** at this fork block (~140 ETH reported by the original disclosure).

**Loss: ~27.08 WETH (reported ~140 ETH).** Bug class: **ERC-404/"ERC-X" hybrid: fractional ERC20 transfer triggers an asymmetric NFT mint/burn that mints NFTs (= whole-token value) without backing balance**.

| Field | Value |
|---|---|
| Date | Feb 2024 (fork at **19,226,507**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `MINER` / `ERC_X` `0xE77EC1bF3A5C95bFe3be7BDbACfe3ac1c7E454CD` (v0.8.24) |
| Victim pool | MINER/WETH Uni V3 `0x732276168b421D4792E743711E1A48172EA574a2` |
| Attacker | EOA `0xea75AeC1…EFbA` / contract `0xbFF51c9c…Bf29` |
| Attack tx | `0x75e3aeb00df69882a1b15d424e5e642650326ca3b923d7fd1922d57c51bc2c78` |
| Loss | **+27.078 WETH (reported ~140 ETH)** |
| Bug class | ERC-404 mint/burn boundary asymmetry |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Miner_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Miner_exp" (rewrite)

2,000× 0.5e18 fractional transfers in V3 callback mint unbacked units → satisfy `IIA` → **+27.078 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-Miner_exp` forks Ethereum at block **19,226,507**:

- PoC: net **+27.0779940952694085 WETH** (tx `0x75e3aeb0…2c78`).
- Registry notes: classes `vuln/logic/state-update · vuln/defi/slippage`.
