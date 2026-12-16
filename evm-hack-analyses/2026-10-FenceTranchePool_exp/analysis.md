# 2026-10 — FenceTranchePool: Fence tranche pool — the UTC rollover credits a scheduled principal payment that was never paid, and draw pays it again

**Incident summary:** A Valinor Digital / Fence Finance tranche pool on Avalanche lets anyone open a facility, name themselves borrower, fund principal, and draw it back. Cycle 1 is a wash: Aave V3 flash-lends 1,013,353.611686 USDC, the new facility is funded with it, draw returns it, and the flash is repaid with a 506.676806 USDC premium the attacker supplied. Pool balance is unchanged output.txt:525. Outstanding principal now equals funded principal, so a second draw of the same size must fail. It does fail if time does not move output.txt:744. vm.warp to the next UTC midnight makes the same draw (0x8e27c105, identical arguments) transfer 1,013,353.611686 USDC from the pool to the borrower output.txt:548. No second flash, no repayment, no role. A storage word on the pool changes its low 32 bits from 0x6adfe980 (2026-10-27 00:00:00 UTC) to 0x6ae13b00 (2026-10-28 00:00:00 UTC), which is the SCHEDULE_DAY the finalize call set output.txt:558. The pool treated that boundary as "principal was paid". RECONSTRUCTED from the @Summary in test/FenceTranchePool_exp.sol and the trace. The pool source is not in sourc

**Loss: 1,013,353.611686 USDC (1013353611686), the pool's entire balance, on the second draw output.txt:357, output.txt:546. Pool balance after is 0 output.txt:358.** Bug class: **vuln/logic · vuln/defi · vuln/input-validation**.

| Field | Value |
|---|---|
| Date | Avalanche / fork block 98,731,442 = 2026-10-27 23:56:40 UTC, day index 20,753 output.txt:362. Warp to 1,793,145,603 = 2026-10-28 00:00:03 UTC, day index 20,754 output.txt:533 |
| Chain / block | Avalanche / fork block 98,731,442 = 2026-10-27 23:56:40 UTC, day index 20,753 output.txt:362. Warp to 1,793,145,603 = 2026-10-28 00:00:03 UTC, day index 20,754 output.txt:533 |
| Vulnerable contract | Tranche pool 0xE25CB545Bdd47a8Ec2d08001cb5661B00D47621a. UNVERIFIED. Draw selector 0x8e27c105. sources/ is empty |
| Victim / pool | 1,013,353.611686 |
| Attacker | 0x6ff1c3ffa622e1062168f3497a275be9cc2b1246 |
| Attack tx | First draw 0x19ab145e7f771549ca2f1da4b1768d7f728834015b2480ddb5be19c9769899fd (2026-10-27 23:56:41 UTC). Second draw 0x3f6b23292a2e9c2956c7ac56d0b1f79b0271b49edec2156d2675ddf1de058c77 (2026-10-28 00:00:03 UTC) |
| Loss | 1,013,353.611686 USDC (1013353611686), the pool's entire balance, on the second draw output.txt:357, output.txt:546. Pool balance after is 0 output.txt:358 |
| Bug class | vuln/logic · vuln/defi · vuln/input-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-FenceTranchePool_exp/FenceTranchePool_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-FenceTranchePool_exp" (rewrite)

A Valinor Digital / Fence Finance tranche pool on Avalanche lets anyone open a facility, name themselves borrower, fund principal, and draw it back. Cycle 1 is a wash: Aave V3 flash-lends 1,013,353.611686 USDC, the new facility is funded with it, draw returns it, and the flash is repaid with a 506.676806 USDC premium the attacker supplied. Pool balance is unchanged output.txt:525. Outstanding principal now equals funded principal, so a second draw of the same size must fail. It does fail if time does not move output.txt:744. vm.warp to the next UTC midnight makes the same draw (0x8e27c105, identical arguments) transfer 1,013,353.611686 USDC from the pool to the borrower output.txt:548. No second flash, no repayment, no role. A storage word on the pool changes its low 32 bits from 0x6adfe980 (2026-10-27 00:00:00 UTC) to 0x6ae13b00 (2026-10-28 00:00:00 UTC), which is the SCHEDULE_DAY the finalize call set output.txt:558. The pool treated that boundary as "principal was paid". RECONSTRUCTED from the @Summary in test/FenceTranchePool_exp.sol and the trace. The pool source is not in sourc

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-FenceTranchePool_exp`: loss 1,013,353.611686 USDC (1013353611686), the pool's entire balance, on the second draw output.txt:357, output.txt:546. Pool balance after is 0 output.txt:358; date Avalanche / fork block 98,731,442 = 2026-10-27 23:56:40 UTC, day index 20,753 output.txt:362. Warp to 1,793,145,603 = 2026-10-28 00:00:03 UTC, day index 20,754 output.txt:533.
- Registry classes: `vuln/logic · vuln/defi · vuln/input-validation`.
