# 2026-09 — BonfireSwap: BonfireSwap transfer spends any holder's standing allowance — missing caller check on the router's force-sell

**Incident summary:** BonfireSwap is a custom BSC router for the reflective BONFIRE token (0x5e90253f…5590, 10% tax / 5% reflection, pair 0xD3F478F0…38f2 with WBNB). Holders who had used the router still had a standing approve to it. transfer, simpleTransfer, and loggedTransfer all call _safeTransferFrom(token, to, pancakePair, amount) where to is a caller-chosen address. There is no msg.sender == to check and no check that the caller was the one who granted the allowance. The pull succeeds solely because the victim previously approved the router. The router's skimPools then hands the excess BONFIRE sitting on the pair to beneficiary — the attacker — rather than paying WBNB on that leg. The attacker later calls the router's own sell on the collected balance. In this offline fork the five largest real victims are drained with their real allowances and the real in-trace chunk sizes. Two sells return 32.027618655416874391 and 26.753320461992707786 WBNB, unwrapped to 58.780939117409582177 BNB output.txt:357. The historical tx sold the full collected stack for about 33.22 + 32.86 = 66.08 WBNB; this subset is t

**Loss: Full incident ~66.08 WBNB (~$47–50K) across ~41 holders. This PoC, the five largest victims, realizes 58.780939117409582177 BNB output.txt:357.** Bug class: **vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/input-validation/missing**.

| Field | Value |
|---|---|
| Date | BNB Smart Chain / attack block 122,003,954 (fork parent 122,003,953 output.txt:361) / 2026-09-15 09:15:32 UTC |
| Chain / block | BNB Smart Chain / attack block 122,003,954 (fork parent 122,003,953 output.txt:361) / 2026-09-15 09:15:32 UTC |
| Vulnerable contract | BonfireSwap router — 0x17e801E17CeFC6334059189c178D4783830E03D3 |
| Victim / pool | +58.780939117409582177 |
| Attacker | 0x2B5bF7D9D9Dc1EEc68f40C6B7a8f197e65f9731a |
| Attacker contract | 0x28E976Ea7b83553d6D1D45CE81334156A2632127 (created by the attack tx; to is empty) |
| Attack tx | 0xb4c00e8f3ba815b6c70f45026f8794d2c1f079646a89919077688ce60692193f |
| Loss | Full incident ~66.08 WBNB (~$47–50K) across ~41 holders. This PoC, the five largest victims, realizes 58.780939117409582177 BNB output.txt:357 |
| Bug class | vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/input-validation/missing |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-BonfireSwap_exp/BonfireSwap_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-BonfireSwap_exp" (rewrite)

BonfireSwap is a custom BSC router for the reflective BONFIRE token (0x5e90253f…5590, 10% tax / 5% reflection, pair 0xD3F478F0…38f2 with WBNB). Holders who had used the router still had a standing approve to it. transfer, simpleTransfer, and loggedTransfer all call _safeTransferFrom(token, to, pancakePair, amount) where to is a caller-chosen address. There is no msg.sender == to check and no check that the caller was the one who granted the allowance. The pull succeeds solely because the victim previously approved the router. The router's skimPools then hands the excess BONFIRE sitting on the pair to beneficiary — the attacker — rather than paying WBNB on that leg. The attacker later calls the router's own sell on the collected balance. In this offline fork the five largest real victims are drained with their real allowances and the real in-trace chunk sizes. Two sells return 32.027618655416874391 and 26.753320461992707786 WBNB, unwrapped to 58.780939117409582177 BNB output.txt:357. The historical tx sold the full collected stack for about 33.22 + 32.86 = 66.08 WBNB; this subset is t

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-BonfireSwap_exp`: loss Full incident ~66.08 WBNB (~$47–50K) across ~41 holders. This PoC, the five largest victims, realizes 58.780939117409582177 BNB output.txt:357; date BNB Smart Chain / attack block 122,003,954 (fork parent 122,003,953 output.txt:361) / 2026-09-15 09:15:32 UTC.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/input-validation/missing`.
