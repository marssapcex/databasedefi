# 2023-12 — Pine Protocol: two NFT lending pools **share one lender vault**, and `flashLoan()`'s only check is `vault WETH balance after == before + fee` — so call `repay()` on the **other** pool inside the callback: its principal lands back in the same vault and the check passes while the loan was never really repaid; meanwhile the settled loan returns its NFT collateral: NFT 3324 (~4.26 WETH) for ~0 cost (~$90K total)

**Incident summary:** Pine Protocol runs two NFT lending pools — new `ERC721LendingPool02` `0xC3f4659588b13f23E09Ec54783A3c407e39ad589` (impl v0.8.3, opt 200) and old `0x2405913d5…` — that **share the same lender vault** (`_fundSource` = Gnosis Safe `0xc490E4646A91C3CBaFa8c55540c94Dcd0212037e`). `flashLoan()` (ERC721LendingPool02.sol:1607-1650) sends WETH out of the shared vault, runs the borrower callback, then enforces only `availableLiquidityAfter == availableLiquidityBefore + amountFee` where `availableLiquidity = IERC20(_reserve).balanceOf(_fundSource)` — asking only *"is the vault's WETH back where it started?"*, not who repaid or what was given up. `repay()` on the **other** pool (lines 1769-1900) pulls the repay amount from the caller, forwards the loan principal **back into that same shared vault**, and once settled **returns the NFT collateral to the borrower**.

Attack (Ethereum mainnet, fork at **18,835,344**, **Dec 23, 2023**, tx `0xec7523660f8b66d9e4a5931d97ad8b30acc679c973b20038ba4c15d4336b393d`; attacker EOA `0x05324c970713450bA0Bc12EfD840034FCB0A4BAa`, contract `0x1d5586dA44328f28BFbBf59b808a87584355b3eF`; collateral Pudgy Penguins `0xBd3531dA5CF5857e7CfAA92426877b022e612cf8` id **3324**):
1. initiates `flashLoan()` on one pool;
2. inside the callback calls `repay()` on the **sibling pool**: the incoming principal restores the shared vault's WETH balance, so the flash-loan solvency check passes — the loan was never actually repaid from the attacker's own funds;
3. the `repay()` settles the victim's loan and **releases the NFT collateral** to the borrower (the attacker) → reclaims **1 PPG (~4.26 WETH collateral value)** for ≈ **−0.30 WETH** net cost;
4. ~**$90K** total across victims (hacked.slowmist.io).

**Loss: ~$90K total; 1 PPG (~4.26 WETH) this PoC.** Bug class: **broken accounting invariant — a flash-loan repayment check satisfiable by a side-effect of an unrelated function on a sibling contract sharing the same fund source**.

| Field | Value |
|---|---|
| Date | Dec 23, 2023 (fork at **18,835,344**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ERC721LendingPool02` new `0xC3f46595…d589`, old `0x2405913d…` |
| Shared lender vault | Gnosis Safe `0xc490E4646A91C3CBaFa8c55540c94Dcd0212037e` |
| Collateral NFT | Pudgy Penguins `0xBd3531dA…2cf8` id 3324 |
| Attacker | EOA `0x05324c97…4BAa` / contract `0x1d5586dA…b3eF` |
| Attack tx | `0xec7523660f8b66d9e4a5931d97ad8b30acc679c973b20038ba4c15d4336b393d` |
| Loss | **~$90K total; 1 PPG (~4.26 WETH) here** |
| Bug class | Cross-pool `repay()` satisfies `flashLoan` check |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PineProtocol_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "PineProtocol_exp" (rewrite)

`flashLoan` on pool A → `repay` on pool B restores shared vault → collateral returned → +1 PPG (~4.26 WETH).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-PineProtocol_exp` forks Ethereum at block **18,835,344**:

- PoC: net cost ≈ −0.30 WETH; reclaimed PPG 3324 (~4.26 WETH) (tx `0xec752366…393d`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/logic/missing-check`.
