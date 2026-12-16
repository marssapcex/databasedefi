# 2026-06 — AmbientCrocSwapDex: Ambient (CrocSwap) Exploit — Native-ETH Surplus Settlement Drained via a Self-Dealt Grid-Walk + Range Harvest

**Incident summary:** 1. Ambient (CrocSwap) is a single-contract concentrated-liquidity AMM. Every user action — swap, mint, burn, harvest — is dispatched as a userCmd(callpath, cmd) into one of several delegatecall "sidecar" modules (HotPath for swaps, WarmPath for LP, ColdPath for surplus collateral). All of them settle token movement through the shared SettleLayer mixin. 2. SettleLayer.settleFlows(...) takes a reserveFlags byte. When BASE_RESERVE_FLAG (0x1) is set, the base-side flow is settled against the caller's on-exchange surplus collateral balance (userBals_[key].surplusCollateral_) instead of a real token transfer (contracts_mixins_SettleLayer.sol#L154-L182). For the native-ETH base side this means the curve's debits/credits become pure ledger arithmetic against a balance the attacker pre-funded. 3. The attacker flash-borrows 50 WETH from Balancer, unwraps it to ETH, and deposits it as native surplus collateral via ColdPath command 73 (DEPOSIT_SURPLUS_CODE) — userBals_[attacker][0x0].surplusCollateral_ = 50e18 (output.txt:115-120). 4. With a funded surplus account, the attacker walks the pool's

**Loss: ~33.72 WETH + ~55,913.81 USDC extracted from Ambient's ETH/USDC pool in a single tx (33.722565733260544689 WETH and 55,913.808223 USDC asserted by the PoC; together ≈ the ~$67.85K the attack helper netted after convertin.** Bug class: **vuln/logic/state-update · vuln/logic/incorrect-state-transition**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 25,266,404 / June 2026 |
| Chain / block | Ethereum mainnet / fork block 25,266,404 / June 2026 |
| Vulnerable contract | CrocSwapDex (proxy) — 0xAaAaAAAaA24eEeb8d57D431224f73832bC34f688; the bug lives in the shared SettleLayer mixin reached through both the swap (HotPath) and LP (WarmPath impl 0xd268767BE4597151Ce2BB4a70A9E368ff26cB195) call paths |
| Victim / pool | Ambient native-ETH / USDC pool, poolIdx = 420 inside CrocSwapDex (single-contract AMM; no separate pair address) |
| Attacker | 0x0000000000037E625B2502C26029Aea237f102aF |
| Attacker contract | 0xAAC14D196A9E27923A92D8e87E3b6A5DCD4fEc1B |
| Attack tx | 0xb2fc668c42623261074de6fc30d583efede2b0e20d7aded42b7b634f9322ff52 |
| Loss | ~33.72 WETH + ~55,913.81 USDC extracted from Ambient's ETH/USDC pool in a single tx (33.722565733260544689 WETH and 55,913.808223 USDC asserted by the PoC; together ≈ the ~$67.85K the attack helper netted after converting USDC→WETH on-chain) |
| Bug class | vuln/logic/state-update · vuln/logic/incorrect-state-transition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-AmbientCrocSwapDex_exp/AmbientCrocSwapDex_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-AmbientCrocSwapDex_exp" (rewrite)

1. Ambient (CrocSwap) is a single-contract concentrated-liquidity AMM. Every user action — swap, mint, burn, harvest — is dispatched as a userCmd(callpath, cmd) into one of several delegatecall "sidecar" modules (HotPath for swaps, WarmPath for LP, ColdPath for surplus collateral). All of them settle token movement through the shared SettleLayer mixin. 2. SettleLayer.settleFlows(...) takes a reserveFlags byte. When BASE_RESERVE_FLAG (0x1) is set, the base-side flow is settled against the caller's on-exchange surplus collateral balance (userBals_[key].surplusCollateral_) instead of a real token transfer (contracts_mixins_SettleLayer.sol#L154-L182). For the native-ETH base side this means the curve's debits/credits become pure ledger arithmetic against a balance the attacker pre-funded. 3. The attacker flash-borrows 50 WETH from Balancer, unwraps it to ETH, and deposits it as native surplus collateral via ColdPath command 73 (DEPOSIT_SURPLUS_CODE) — userBals_[attacker][0x0].surplusCollateral_ = 50e18 (output.txt:115-120). 4. With a funded surplus account, the attacker walks the pool's

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-AmbientCrocSwapDex_exp`: loss ~33.72 WETH + ~55,913.81 USDC extracted from Ambient's ETH/USDC pool in a single tx (33.722565733260544689 WETH and 55,913.808223 USDC asserted by the PoC; together ≈ the ~$67.85K the attack helper netted after converting USDC→WETH on-chain); date Ethereum mainnet / fork block 25,266,404 / June 2026.
- Registry classes: `vuln/logic/state-update · vuln/logic/incorrect-state-transition`.
