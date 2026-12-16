# 2025-03 — unverified `swapit()` helper (Base): a public, unauthenticated **`swapit()`** swaps the contract's own USDC through a thin Aerodrome pool for OFFICIALYE — anyone can buy the token first, trigger the contract's market sell, and sell into its price impact: 980.32 USDC

**Incident summary:** The victim `0xdE7CA40aE3C3430723A2d1E3AE0e6e27152744B0` (Base, **unverified**) is a small "swap helper" holding a **USDC** balance and bound to the low-cap **OFFICIALYE** token (`0xedb54f9ffA78f0A0d50dC0c1534f4cBAd2ff3F35`) traded on a shallow **Aerodrome** USDC pool (Uniswap-V2-fork AMM on Base; router `swapExactTokensForTokens`). It exposes a function **`swapit()`** — by the PoC interface `IUnverifiedDe7cSwapper { function swapit() external; }` — with **no owner check**: any caller makes the contract market-sell its own USDC into the pool (missing owner check / sandwich / slippage). Because in a constant-product AMM a large swap moves the price, an attacker who buys first, forces the contract's sell, then sells into the impact harvests the difference.

Attack (Base, block **27,235,725**, **2025-03**, tx `0x6f027b83222ea0eea50fe673d7e14836357e55c50a551ab3e2f9623b5854b613`; attacker EOA `0x97d8170e04771826A31C4c9B81E9f9191a1C8613`, contract `0x123c06D5CA1Dd1a518118e786A1976BED5e16aA3`):
1. flash-borrows **3,300 USDC** from Morpho Blue;
2. buys OFFICIALYE from the Aerodrome pool to front-run the contract's sell;
3. calls the permissionless **`swapit()`**, forcing the contract to swap its own USDC for OFFICIALYE at the moved price;
4. sells the purchased OFFICIALYE into the contract's price impact, repays the flash loan;
5. nets **+980.32 USDC (~$980)** from the helper's own balance.

**Loss: 980.32 USDC (~$980).** Bug class: **public, unauthenticated `swapit()` swapping the contract's own USDC through a low-liquidity Aerodrome pool (sandwich)**.

| Field | Value |
|---|---|
| Date | 2025-03 (block **27,235,725**) |
| Chain / block | Base |
| Vulnerable contract | unverified `swapit` helper `0xdE7CA40aE3C3430723A2d1E3AE0e6e27152744B0` (unverified) |
| Token | OFFICIALYE `0xedb54f9ffA78f0A0d50dC0c1534f4cBAd2ff3F35` |
| Attacker | EOA `0x97d8170e…8613` / contract `0x123c06D5…6aA3` |
| Attack tx | `0x6f027b83222ea0eea50fe673d7e14836357e55c50a551ab3e2f9623b5854b613` |
| Loss | **980.32 USDC (~$980)** |
| Bug class | Unauthenticated `swapit()` sandwich |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-unverified_de7c_exp/unverified_de7c_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_de7c_exp" (rewrite)

Flash 3,300 USDC → buy token → call `swapit()` → contract sells USDC → sell into impact → +980 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-unverified_de7c_exp` forks Base at block **27,235,725**:

- PoC: 3,300 USDC Morpho flash; **980.32 USDC** drained (tx `0x6f027b83…b613`).
- Registry notes: classes `vuln/access-control/missing-owner-check · vuln/defi/sandwich-attack · vuln/defi/slippage`.
