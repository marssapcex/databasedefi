# 2026-05 — YSDAO: YSDAO Exploit — Balance-vs-Reserve "Add/Remove Liquidity" Tax Bypass + Permissionless Staking.sync() Price Pump

**Incident summary:** YSDAO is a "fee-on-transfer" token. To avoid taxing legitimate LP mint/burn, its transfer hook tries to *guess* whether a pair-side transfer is a buy, a sell, an add-liquidity, or a remove-liquidity event — purely by comparing the pair's current USDT balance against the pair's last-synced USDT reserve (_isAddLiquidity / _isRemoveLiquidity): Both predicates are trivially forgeable by an attacker who controls a Pancake V2 swap() callback (the pair sends the output token *before* the K-check), and by simply transferring 1 USDT into the pair. The attacker uses this to make both the buy and the sell take the *untaxed* "liquidity" code paths in YSDAO._transfer — dodging the 3% buy/sell fee, the cooldown (coldTime), and the 25%/4 profit tax that would otherwise have clawed back the gains. To make the round-trip profitable, the attacker also calls the permissionless Staking.sync(), which donates the staking contract's entire USDT balance (164,833.57 USDT) into the pair and sync()s it — pumping the YSDAO price so the YSDAO bought cheaply (with the remove-liquidity tax skipped) sells back for

**Loss: ~19,490.91 USDT (≈ $19.49K) extracted from the YSDAO/USDT PancakeSwap V2 pair.** Bug class: **vuln/logic/wrong-condition · vuln/access-control/missing-auth · vuln/defi/fee-manipulation · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | BSC / 101,088,361 (forked at −1) / 2026-05-29 |
| Chain / block | BSC / 101,088,361 (forked at −1) / 2026-05-29 |
| Vulnerable contract | YSDAO — 0xC036A13d7A6A84677DfCCeC483eed124654B7918 |
| Victim / pool | YSDAO/USDT V2 pair — 0x24Df7bdBC67b0EB03074Ea9d8CbbA0445fB35937 (token0 = USDT, token1 = YSDAO) |
| Attacker | 0x8114650Cfd2617CD05C59898De7C620ae413b460 |
| Attacker contract | 0xafBf780569B95C5766F78b9CC5788899Aa5616Af |
| Attack tx | 0x91f26d96373bbec6a6a8517c7be995a739d65f20fed589d53bc47d8140f91907 |
| Loss | ~19,490.91 USDT (≈ $19.49K) extracted from the YSDAO/USDT PancakeSwap V2 pair |
| Bug class | vuln/logic/wrong-condition · vuln/access-control/missing-auth · vuln/defi/fee-manipulation · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-YSDAO_exp/YSDAO_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-YSDAO_exp" (rewrite)

YSDAO is a "fee-on-transfer" token. To avoid taxing legitimate LP mint/burn, its transfer hook tries to *guess* whether a pair-side transfer is a buy, a sell, an add-liquidity, or a remove-liquidity event — purely by comparing the pair's current USDT balance against the pair's last-synced USDT reserve (_isAddLiquidity / _isRemoveLiquidity): Both predicates are trivially forgeable by an attacker who controls a Pancake V2 swap() callback (the pair sends the output token *before* the K-check), and by simply transferring 1 USDT into the pair. The attacker uses this to make both the buy and the sell take the *untaxed* "liquidity" code paths in YSDAO._transfer — dodging the 3% buy/sell fee, the cooldown (coldTime), and the 25%/4 profit tax that would otherwise have clawed back the gains. To make the round-trip profitable, the attacker also calls the permissionless Staking.sync(), which donates the staking contract's entire USDT balance (164,833.57 USDT) into the pair and sync()s it — pumping the YSDAO price so the YSDAO bought cheaply (with the remove-liquidity tax skipped) sells back for

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-YSDAO_exp`: loss ~19,490.91 USDT (≈ $19.49K) extracted from the YSDAO/USDT PancakeSwap V2 pair; date BSC / 101,088,361 (forked at −1) / 2026-05-29.
- Registry classes: `vuln/logic/wrong-condition · vuln/access-control/missing-auth · vuln/defi/fee-manipulation · vuln/oracle/price-manipulation`.
