# 2024-11 — DeltaPrime (Arbitrum): the `TraderJoeV2ArbitrumFacet`'s `claimReward(pair, ids)` takes an **unwhitelisted attacker-supplied `pair`** (every other function checks `isPairWhitelisted`), credits `balanceAfter − balanceBefore` around `pair`'s external `claim()` call, and has **no `remainsSolvent` modifier** — a `FakePairContract` re-enters the loan's un-guarded `wrapNativeToken()` to turn borrowed ETH into WETH inside the loan: 66.6195 WETH per loop (~$4.75M campaign)

**Incident summary:** DeltaPrime is an under-collateralized margin-lending protocol: users open a **SmartLoan** (beacon proxy via `SmartLoansFactory.createLoan()`, beacon `0x62Cf82FB0484aF382714cD09296260edc1DC0c6c`, factory(TUP) `0xFf5e3dDaefF411a1dC6CcE00014e4Bca39265c20`) that can `borrow()` from shared pools and exposes DeFi integration facets, with a `remainsSolvent` modifier on dangerous functions. **`TraderJoeV2ArbitrumFacet`** (`0xD6002c3f5A53107cb11cC0b8DE5F76f61f18Cb5d`, Solidity v0.8.17, optimizer 1 run / 10 runs) has `claimReward(ILBPair pair, uint256[] ids)` meant to claim TJ-V2 liquidity-mining rewards and forward them to the owner. It (1) **trusts an attacker-supplied `pair` with no whitelist check** — reads the "reward hook" and "reward token" from `pair` itself (TraderJoeV2Facet.sol:91-110), while every other liquidity function calls `isPairWhitelisted(pair)`; (2) **computes the reward as a raw balance delta** `balanceAfter − balanceBefore` around an external `baseRewarder.claim()` call — which is **attacker code**; (3) **has no `remainsSolvent` modifier**, never checking the loan is still backed after paying out. The attacker makes `pair` a `FakePairContract` whose `claim()` re-enters the same SmartLoan. `claimReward` is `nonReentrant` but **`wrapNativeToken()` is not** (SmartLoanWrappedNativeTokenFacet.sol:16-26), so the reentrant call succeeds: during it the attacker stuffs the loan with **ETH borrowed from DeltaPrime + ETH from a Balancer flash loan**, and `wrapNativeToken()` turns all of it into WETH inside the loan. When control returns, `claimReward` sees a huge WETH balance increase and **transfers the entire amount to the attacker as "reward"**.

Attack (Arbitrum, block **273,278,741**, **2024-11-11** UTC, tx `0x6a2f989b5493b52ffc078d0a59a3bf9727d134b403aa6e0bf309fd513a728f7f`; attacker EOA `0xb87881637b5c8e6885c51ab7d895e53fa7d7c567`, contract `0x0b2bcf06f740c322bc7276b6b90de08812ce9bfe`; victim WETH pool `0x2E2fE9Bc7904649b65B6373bAF40F9e2E0b883c5`, impl `0x0b4c71fc…1a5A`):
1. opens/uses a SmartLoan, borrows from the WETH pool, takes a Balancer flash loan;
2. calls `claimReward(FakePairContract, ids)` → `claim()` re-enters `wrapNativeToken()` → loan's ETH becomes WETH;
3. `claimReward` credits the WETH delta as "reward" and sends it to the attacker;
4. repays the flash loan; keeps the DeltaPrime-borrowed **66.6195 WETH ≈ $211K** per loop; campaign across multiple pools/loops totals **~$4.75M**.

**Loss: ~$4.75M total (66.6195 WETH PoC).** Bug class: **missing input validation (un-whitelisted pair) + cross-function reentrancy + missing solvency post-check → borrowed funds paid out as "reward"**.

| Field | Value |
|---|---|
| Date | 2024-11-11 (block **273,278,741**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `TraderJoeV2ArbitrumFacet` `0xD6002c3f5A53107cb11cC0b8DE5F76f61f18Cb5d` (v0.8.17) |
| SmartLoan beacon | `0x62Cf82FB0484aF382714cD09296260edc1DC0c6c` |
| Victim pool | WETH pool `0x2E2fE9Bc7904649b65B6373bAF40F9e2E0b883c5` |
| Attacker | EOA `0xb8788163…c567` / contract `0x0b2bcf06…9bfe` |
| Attack tx | `0x6a2f989b5493b52ffc078d0a59a3bf9727d134b403aa6e0bf309fd513a728f7f` |
| Loss | **66.6195 WETH per loop (~$211K); ~$4.75M total** |
| Bug class | Fake pair + cross-facet reentrancy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DeltaPrime_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DeltaPrime_exp" (rewrite)

Fake pair `claim()` re-enters unguarded `wrapNativeToken` → WETH delta counted as reward → paid out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-DeltaPrime_exp` forks Arbitrum at block **273,278,741**:

- PoC: **66.6195 WETH** per loop; ~$4.75M campaign (tx `0x6a2f989b…8f7f`).
- Registry notes: classes `vuln/reentrancy/cross-function · vuln/logic/missing-validation`.
