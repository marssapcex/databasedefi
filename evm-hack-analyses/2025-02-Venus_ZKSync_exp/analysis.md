# 2025-02 — Venus on zkSync Era: `ERC4626Oracle` prices **wUSDM** from `wUSDM.convertToAssets(1e18)`, and wUSDM's `totalAssets()` is just its raw USDM balance — **donate USDM directly to the vault to inflate the oracle price** with no shares minted — open a leveraged position, self-liquidate: 86.72 WETH (~$201.6K)

**Incident summary:** Venus Core Pool on zkSync listed **wUSDM** (Mountain Protocol's ERC4626 wrapper over USDM, `0xA900cbE7739c96D2B153a273953620A701d5442b`) as a market (`vUSDM` `0x183dE3C349fCf546aAe925E1c7F364EA6FB4033c`; `VToken` compiled with `zkVM-0.8.25-1.0.1`). Its USD price is computed by Venus's **`ERC4626Oracle`** (`0x7Fb95a0B7b933A9F3Fe3Ead4b69B0267BD8Fe55F`), which simply reads the **live** ERC4626 share-to-asset rate: `return IERC4626(CORRELATED_TOKEN).convertToAssets(EXP_SCALE);` (contracts_oracles_ERC4626Oracle.sol:26-28). And wUSDM's `totalAssets()` is just **its raw USDM balance**: `return _asset.balanceOf(address(this));` (ERC4626Upgradeable.sol:103-105) — so **anyone can raise wUSDM's oracle price by transferring USDM straight into the wUSDM contract**: no shares minted, but `convertToAssets(1e18)` (and the oracle price) jumps — an ERC4626 inflation/donation attack on an oracle price feed, manipulable spot-rate oracle used in liquidation math.

Attack (zkSync Era, block **56,669,987** (fork **56,669,986**), **Feb 2025**, tx `0x35a0172fb6bd450ceb29aa67dc85221826dfd0b7528375400b4ccf15c1eed0d8`; attacker EOA `0x16bE708e257a0dF0F4275eCD9B0f70cE4B45430C`, contract `0x68c8020A052d5061760e2AbF5726D59D4ebe3506`; Aave V3 flash **2,100 WETH** from `0x78e30497a3c7527d953c6B1E3541b021A98Ac43c`):
1. flash-loans 2,100 WETH from Aave V3;
2. opens a vWETH/vUSDM position — supplies wUSDM as collateral and borrows WETH (or the reverse), structuring it so it becomes liquidatable;
3. donates USDM to the wUSDM contract, inflating `convertToAssets` and hence the oracle price;
4. **self-liquidates** the position: repays the debt and seizes the inflated-value wUSDM collateral at the liquidation incentive — the drain;
5. extracts **86.7211 WETH ≈ $201,600**; Venus disclosed the loss and reimbursed affected suppliers (post-mortem: community.venus.io/t/post-mortem-wusdm-donation-attack-on-venus-zksync/5004).

**Loss: 86.72 WETH (~$201.6K).** Bug class: **ERC4626 inflation / donation attack on an oracle price feed; manipulable spot-rate oracle used in liquidation math**.

| Field | Value |
|---|---|
| Date | Feb 2025 (block **56,669,987**) |
| Chain / block | zkSync Era |
| Vulnerable contract | `ERC4626Oracle` `0x7Fb95a0B7b933A9F3Fe3Ead4b69B0267BD8Fe55F` |
| Market | `vUSDM` `0x183dE3C349fCf546aAe925E1c7F364EA6FB4033c` (underlying wUSDM) |
| Manipulated token | wUSDM `0xA900cbE7739c96D2B153a273953620A701d5442b` |
| Flash loan | 2,100 WETH Aave V3 `0x78e30497…Ac43c` |
| Attacker | EOA `0x16bE708e…430C` / contract `0x68c8020A…3506` |
| Attack tx | `0x35a0172fb6bd450ceb29aa67dc85221826dfd0b7528375400b4ccf15c1eed0d8` |
| Loss | **86.72 WETH (~$201.6K)** |
| Bug class | ERC4626 donation → oracle inflation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-Venus_ZKSync_exp/Venus_ZKSync_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Venus_ZKSync_exp" (rewrite)

2,100 WETH flash → position with wUSDM collateral → donate USDM to inflate `convertToAssets` → self-liquidate for 86.72 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-Venus_ZKSync_exp` forks zkSync Era at block **56,669,986**:

- PoC: 2,100 WETH flash; **+86.7211 WETH** ≈ $201,600 (tx `0x35a0172f…d0d8`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/arithmetic/rounding`.
