# 2026-11 — EyeOnTheSky: burn mixes reflection units with token units

**Incident summary:** burn subtracts its argument from _rOwned and from _tTotal, and it does not subtract it from _rTotal. The published receipt burns 692849680681943412647198, which is far larger than the holder's token balance and small enough to fit in their reflection balance. After that burn the pair's balanceOf is 1. sync writes 1 into the token reserve and leaves the WBNB reserve unchanged. Burning 3 more units makes balanceOf of the pair 6821335301070826993102 with no transfer in. swap then pays 124.702548070145220571 WBNB, the same amount as the published receipt, and leaves 1 wei in the pair. The same swap, without the two burns, reverts. The WBNB does not move. _rOwned is a reflection balance. _tTotal is the token-unit supply. The check compares those two different units, then subtracts the same integer from both. _rTotal is not updated, so the rate _rTotal / _tTotal changes. balanceOf for an ordinary account is _rOwned / rate, so the pair's reported balance moves even though its reflection balance did not. sync then copies that reported balance into the reserve, and swap treats a later increas

**Loss: ~$68.7K. The receipt and this reconstruction both move 124.702548070145220571 WBNB..** Bug class: **vuln/defi/reserve-manipulation · vuln/arithmetic/unit-mismatch**.

| Field | Value |
|---|---|
| Date | BNB Chain, block 136510890 (one block before the transaction), 2026-11-29 |
| Chain / block | BNB Chain, block 136510890 (one block before the transaction), 2026-11-29 |
| Vulnerable contract | EyeOnTheSky 0x6B9Fb752ac6b37C20E975B2f5fFB38806Be16a7E |
| Victim / pool | EyeOnTheSky 0x6B9Fb752ac6b37C20E975B2f5fFB38806Be16a7E, pair 0x8835E92544313ABdBd80d3Fcd09239c7ddFC4b36 |
| Attack tx | https://bscscan.com/tx/0xd5a678978cfece2a1a6d31696d2e92af4be6a0e57e29f12000d138296a8679fd |
| Loss | ~$68.7K. The receipt and this reconstruction both move 124.702548070145220571 WBNB. |
| Bug class | vuln/defi/reserve-manipulation · vuln/arithmetic/unit-mismatch |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-EyeOnTheSky_exp/EyeOnTheSky_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-EyeOnTheSky_exp" (rewrite)

burn subtracts its argument from _rOwned and from _tTotal, and it does not subtract it from _rTotal. The published receipt burns 692849680681943412647198, which is far larger than the holder's token balance and small enough to fit in their reflection balance. After that burn the pair's balanceOf is 1. sync writes 1 into the token reserve and leaves the WBNB reserve unchanged. Burning 3 more units makes balanceOf of the pair 6821335301070826993102 with no transfer in. swap then pays 124.702548070145220571 WBNB, the same amount as the published receipt, and leaves 1 wei in the pair. The same swap, without the two burns, reverts. The WBNB does not move. _rOwned is a reflection balance. _tTotal is the token-unit supply. The check compares those two different units, then subtracts the same integer from both. _rTotal is not updated, so the rate _rTotal / _tTotal changes. balanceOf for an ordinary account is _rOwned / rate, so the pair's reported balance moves even though its reflection balance did not. sync then copies that reported balance into the reserve, and swap treats a later increas

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-EyeOnTheSky_exp`: loss ~$68.7K. The receipt and this reconstruction both move 124.702548070145220571 WBNB.; date BNB Chain, block 136510890 (one block before the transaction), 2026-11-29.
- Registry classes: `vuln/defi/reserve-manipulation · vuln/arithmetic/unit-mismatch`.
