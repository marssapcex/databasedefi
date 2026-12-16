# 2026-09 — LPBonus: LPBonus (MSN LP-reward pool) — reserve-inconsistency between reward accrual and withdrawal lets a flash-manipulated reserve inflate an LP's…

**Incident summary:** 1. LPBonus is an LP-reward pool for the MSN token. Its reward callbacks are all gated require(msg.sender == MSN) — they are hooks the MSN token fires from inside its own transfer/transferFrom. So every reward state change is reachable permissionlessly through ordinary MSN swaps / add- / remove-liquidity. No admin, owner, or signer is in the attacker's path. 2. Accrual (BonusSEND) swaps LPBonus's accumulated MSN fees to FIST and bumps a per-share index with oneshareFIST += fistIn * 1e18 / reserveMSN, where reserveMSN is read from pair.getReserves() at accrual time. Withdrawal (UserRemoveLp → CalcPendingUser) pays user_weight * index using the reserve read at withdrawal time. Both reads come from the same manipulable pair; neither is a TWAP or a consistent snapshot. 3. In one atomic tx the attacker flash-borrows 13,481,395.302739 FIST (output.txt:1564), registers a position while the MSN reserve is ~361–501, crushes the MSN reserve to 89.327789 (output.txt:2511) so BonusSEND funds a huge FIST amount and divides the index by a tiny reserve, restores the reserve to 491.113095 (output.txt

**Loss: Final attacker USDT balance 92,633.859396071632955691 (≈ $92.6k). The exploit's net new USDT, realized by selling the leftover stolen FIST, is 92,607.317234 (output.txt:3846) — matching the reported figure to the wei; th.** Bug class: **vuln/logic/reward-calculation · vuln/oracle/price-manipulation · vuln/defi/fee-manipulation · vuln/defi/flash-loan**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork 124,759,920 (parent of the attack block, pre-manipulation) / 2026-09 |
| Chain / block | BSC (chainId 56) / fork 124,759,920 (parent of the attack block, pre-manipulation) / 2026-09 |
| Vulnerable contract | LPBonus 0x52272524…bb054b — unverified, reversed from bytecode |
| Victim / pool | 0xd8b3ef86…97c1 — 18 dec, 2% transfer fee, fires the LPBonus reward hooks from its own transfer/transferFrom |
| Attacker | 0xb6fff29D…6f7A |
| Attacker contract | 0xa8607269…43c7 |
| Attack tx | 0xecac1563bbb76fb8fefb4a7da4592260a8c1ddde21d7da62b78a9e3769808e6b @ block 124,759,921 |
| Loss | Final attacker USDT balance 92,633.859396071632955691 (≈ $92.6k). The exploit's net new USDT, realized by selling the leftover stolen FIST, is 92,607.317234 (output.txt:3846) — matching the reported figure to the wei; the remaining 26.542161 was the test contract's pre-existing balance (output.txt:1539). |
| Bug class | vuln/logic/reward-calculation · vuln/oracle/price-manipulation · vuln/defi/fee-manipulation · vuln/defi/flash-loan |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-LPBonus_exp/LPBonus_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-LPBonus_exp" (rewrite)

1. LPBonus is an LP-reward pool for the MSN token. Its reward callbacks are all gated require(msg.sender == MSN) — they are hooks the MSN token fires from inside its own transfer/transferFrom. So every reward state change is reachable permissionlessly through ordinary MSN swaps / add- / remove-liquidity. No admin, owner, or signer is in the attacker's path. 2. Accrual (BonusSEND) swaps LPBonus's accumulated MSN fees to FIST and bumps a per-share index with oneshareFIST += fistIn * 1e18 / reserveMSN, where reserveMSN is read from pair.getReserves() at accrual time. Withdrawal (UserRemoveLp → CalcPendingUser) pays user_weight * index using the reserve read at withdrawal time. Both reads come from the same manipulable pair; neither is a TWAP or a consistent snapshot. 3. In one atomic tx the attacker flash-borrows 13,481,395.302739 FIST (output.txt:1564), registers a position while the MSN reserve is ~361–501, crushes the MSN reserve to 89.327789 (output.txt:2511) so BonusSEND funds a huge FIST amount and divides the index by a tiny reserve, restores the reserve to 491.113095 (output.txt

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-LPBonus_exp`: loss Final attacker USDT balance 92,633.859396071632955691 (≈ $92.6k). The exploit's net new USDT, realized by selling the leftover stolen FIST, is 92,607.317234 (output.txt:3846) — matching the reported figure to the wei; the remaining 26.542161 was the test contract's pre-existing balance (output.txt:1539).; date BSC (chainId 56) / fork 124,759,920 (parent of the attack block, pre-manipulation) / 2026-09.
- Registry classes: `vuln/logic/reward-calculation · vuln/oracle/price-manipulation · vuln/defi/fee-manipulation · vuln/defi/flash-loan`.
