# 2026-03 — VTSwapHook: VTSwapHook reserve/fee accounting divergence — Uniswap V4 custom-curve hook books full specified amount into reserves while pricing output o…

**Incident summary:** VTSwapHook is an Aethir-style vesting-token (VT) swap pool built as a Uniswap V4 custom-curve hook (beforeSwapReturnDelta = true). Instead of using V4's concentrated-liquidity math, the hook computes swap output off its own reserve0/reserve1 accounting via an external VTSwapHookHelper, then returns a BeforeSwapDelta so the PoolManager moves tokens on the hook's behalf. The attacker exploited an asymmetry between how the hook prices a swap and how it updates its reserves inside _getUnspecifiedAmount. The flaw: the helper computes the outgoing amount from the fee-reduced input (specifiedAmount returned by the helper is the post-fee figure used for the output), but _getUnspecifiedAmount writes the full pre-fee params.amountSpecified into the incoming reserve. The outgoing side is then debited by only the discounted amount. Net effect: every swap permanently inflates the hook's recorded reserves relative to the tokens the PoolManager actually believes the hook has moved. Because _beforeSwap in BaseCustomCurve builds the BeforeSwapDelta from the *full* specifiedAmount (input) and the *dis

**Loss: 4,507,034.03 vATH + 2,007,935.14 ATH (per @KeyInfo).** Bug class: **vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/defi/fee-manipulation**.

| Field | Value |
|---|---|
| Date | Arbitrum / 446,382,719 / March 2026 |
| Chain / block | Arbitrum / 446,382,719 / March 2026 |
| Vulnerable contract | VTSwapHook — 0xbf4b4A83708474528A93C123F817e7f2A0637a88 |
| Attacker | 0xF378840dE079c70f55218cD3AF99D2D81ba154BA |
| Attacker contract | 0x959EC1872100eccb8C9AC355304fED81FA5d237E |
| Attack tx | 0x61a37afac7991e25391d72846819644a0938ce20ebab25ccf3a1123e1bb9459d |
| Loss | 4,507,034.03 vATH + 2,007,935.14 ATH (per @KeyInfo) |
| Bug class | vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/defi/fee-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-VTSwapHook_exp/VTSwapHook_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-VTSwapHook_exp" (rewrite)

VTSwapHook is an Aethir-style vesting-token (VT) swap pool built as a Uniswap V4 custom-curve hook (beforeSwapReturnDelta = true). Instead of using V4's concentrated-liquidity math, the hook computes swap output off its own reserve0/reserve1 accounting via an external VTSwapHookHelper, then returns a BeforeSwapDelta so the PoolManager moves tokens on the hook's behalf. The attacker exploited an asymmetry between how the hook prices a swap and how it updates its reserves inside _getUnspecifiedAmount. The flaw: the helper computes the outgoing amount from the fee-reduced input (specifiedAmount returned by the helper is the post-fee figure used for the output), but _getUnspecifiedAmount writes the full pre-fee params.amountSpecified into the incoming reserve. The outgoing side is then debited by only the discounted amount. Net effect: every swap permanently inflates the hook's recorded reserves relative to the tokens the PoolManager actually believes the hook has moved. Because _beforeSwap in BaseCustomCurve builds the BeforeSwapDelta from the *full* specifiedAmount (input) and the *dis

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-VTSwapHook_exp`: loss 4,507,034.03 vATH + 2,007,935.14 ATH (per @KeyInfo); date Arbitrum / 446,382,719 / March 2026.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/defi/fee-manipulation`.
