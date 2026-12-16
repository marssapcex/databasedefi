# 2026-10 — FlashLoopAdapter: FlashLoopAdapter — caller self-attests as the Safe, then swapRouter.call runs the victim

**Incident summary:** FlashLoopAdapter is a Zodiac-style module for looping an Aave position through a flash loan and an aggregator. open / close both enter _start, which authenticates with: That is self-attestation. AttackerModule.isModuleEnabled returns true output.txt:103. The adapter then sets _safe to the attacker and, with providerAddr and pool also set to the attacker and flashAmount = 0, every other leg is a no-op against the attacker contract. The one real effect is _swap. It approves tokenIn to swapRouter and does router.call(data) with both arguments taken from Params. The attacker sets swapRouter to a victim Safe and data to execTransactionFromModule(target, 0, inner, 0). Both victims had enabled this adapter, so the Safe singleton 0x41675C09…7461a accepts the call and runs the inner call as the Safe: Victim #2 weETH.transfer of 6.426087021311600894 output.txt:128, Victim #1 Pool.withdraw(weETH, type(uint256).max, attacker) of 1,306.482324969756972729 output.txt:219. Victim #1's collateral was locked by 1,335.255802777509633370 variable WETH debt. Repaying that debt is permissionless and is do

**Loss: 114.096151469674448809 WETH left on the attacker after repaying a 1,400 WETH Morpho flash output.txt:7, output.txt:839. Pre-gas. The test's assertApproxEqRel target is 114.092 WETH (1% tolerance) output.txt:840.** Bug class: **vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/input-validation/missing · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum / fork parent 26,098,263, vm.roll 26,098,264, vm.warp 1,790,867,327 = 2026-10-01 15:08:47 UTC output.txt:12, output.txt:14, output.txt:16 |
| Chain / block | Ethereum / fork parent 26,098,263, vm.roll 26,098,264, vm.warp 1,790,867,327 = 2026-10-01 15:08:47 UTC output.txt:12, output.txt:14, output.txt:16 |
| Vulnerable contract | FlashLoopAdapter 0x16bb8B912da187870C23eC6756bB3FAd061283d8 — verified, sources/FlashLoopAdapter_16bb8B/src_FlashLoopAdapter.sol |
| Victim / pool | 0xCFeDF95a3653a128dFC2E4288758A1a1850D169f — Aave variable WETH debt 1,335.255802777509633370, weETH collateral withdrawn 1,306.482324969756972729 |
| Attacker | 0x42c2633438609881c8fBAb82414eb9A0c45F9353 |
| Attacker contract | 0xF09168963ac7b31917A02Aa82fA9Cd667F4B67ff |
| Attack tx | 0x75328f916b1a0878724d364da5eb12b255160b894cb36c63ed5d718efc616fc4 (block 26,098,264) |
| Loss | 114.096151469674448809 WETH left on the attacker after repaying a 1,400 WETH Morpho flash output.txt:7, output.txt:839. Pre-gas. The test's assertApproxEqRel target is 114.092 WETH (1% tolerance) output.txt:840 |
| Bug class | vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/input-validation/missing · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-FlashLoopAdapter_exp/FlashLoopAdapter_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-FlashLoopAdapter_exp" (rewrite)

FlashLoopAdapter is a Zodiac-style module for looping an Aave position through a flash loan and an aggregator. open / close both enter _start, which authenticates with: That is self-attestation. AttackerModule.isModuleEnabled returns true output.txt:103. The adapter then sets _safe to the attacker and, with providerAddr and pool also set to the attacker and flashAmount = 0, every other leg is a no-op against the attacker contract. The one real effect is _swap. It approves tokenIn to swapRouter and does router.call(data) with both arguments taken from Params. The attacker sets swapRouter to a victim Safe and data to execTransactionFromModule(target, 0, inner, 0). Both victims had enabled this adapter, so the Safe singleton 0x41675C09…7461a accepts the call and runs the inner call as the Safe: Victim #2 weETH.transfer of 6.426087021311600894 output.txt:128, Victim #1 Pool.withdraw(weETH, type(uint256).max, attacker) of 1,306.482324969756972729 output.txt:219. Victim #1's collateral was locked by 1,335.255802777509633370 variable WETH debt. Repaying that debt is permissionless and is do

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-FlashLoopAdapter_exp`: loss 114.096151469674448809 WETH left on the attacker after repaying a 1,400 WETH Morpho flash output.txt:7, output.txt:839. Pre-gas. The test's assertApproxEqRel target is 114.092 WETH (1% tolerance) output.txt:840; date Ethereum / fork parent 26,098,263, vm.roll 26,098,264, vm.warp 1,790,867,327 = 2026-10-01 15:08:47 UTC output.txt:12, output.txt:14, output.txt:16.
- Registry classes: `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/input-validation/missing · vuln/logic/missing-check`.
