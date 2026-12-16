# 2025-08 — unverified Polygon swap router `0xd132…3B0bafF`: `swapSingleToken` trusts an attacker-supplied **fake Uniswap V3 pool** and pays out the victim's full DAI balance inside the callback: 3,131.11 DAI

**Incident summary:** The unverified Polygon contract `0xd132B6e4CdB57E8E992C9b968CD4CcdDE3B0bafF` exposes `swapSingleToken(address pair, address from, address token, bool zeroForOne, uint256 amount)`. Its flow: read `pair.token0()/token1()`, pull `amount` of `token` from `from`, call `pair.swap(...)`, and inside the `uniswapV3SwapCallback(amount0Delta, amount1Delta, data)` it implements, pay the owed token (`amountDelta`) to the pool. **Nothing authenticates `pair` as a genuine protocol pool, and nothing caps the amount paid** — so the callback's `amount0Delta` is attacker-chosen (missing auth / missing validation / slippage / spot-price trust).

Attack (Polygon, block **75,288,028**, **2025-08**, tx `0xf90407e2be3834d8534869af41849f72e9fea666cd7e23bf5c52a2fc0a497a75`; attacker EOA `0xe4B97Db5FAF476DB464Bc271097Fac97d6CE3783`, contract `0x672321F6c952000b5f0b26952D85c98cdDd06D93`):
1. deploys a fake "pair" and a fake ERC-20 "input token";
2. calls `swapSingleToken` with the fake pair and the victim's whole DAI balance as the owed `amount0Delta`;
3. the victim dutifully transfers **3,131.106630910288079590 DAI** (its entire DAI balance) to the fake pair, which forwards it to the attacker.

**Loss: 3,131.11 DAI.** Bug class: **unauthenticated caller-supplied pair/callback — `swapSingleToken` pays out whatever the fake pool asks**.

| Field | Value |
|---|---|
| Date | 2025-08 (block **75,288,028**) |
| Chain / block | Polygon |
| Vulnerable contract | `0xd132B6e4CdB57E8E992C9b968CD4CcdDE3B0bafF` (unverified) |
| Attacker | EOA `0xe4B97Db5…3783` / contract `0x672321F6…6D93` |
| Attack tx | `0xf90407e2be3834d8534869af41849f72e9fea666cd7e23bf5c52a2fc0a497a75` |
| Loss | **3,131.106630910288079590 DAI** |
| Bug class | Missing pair authentication / callback amount trust |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-unverified_d132_exp/unverified_d132_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_d132_exp" (rewrite)

Fake pair + fake token → `swapSingleToken` → callback `amount0Delta` = victim's whole DAI → 3,131.11 DAI sent to fake pair → attacker.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-unverified_d132_exp` forks Polygon at block **75,288,028**:

- PoC: attacker 0 → **3131.106630910288079590 DAI**; victim balance zero (tx `0xf90407e2…9a75`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/defi/slippage · vuln/oracle/spot-price`.
