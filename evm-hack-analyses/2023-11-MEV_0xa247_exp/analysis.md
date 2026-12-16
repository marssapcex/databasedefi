# 2023-11 — MEV-bot fleet `0xa247…`: the shared implementation's `removeAdmin(...)` (selector `0xe7d25975`) rewrites owner/admin slots with **no access control** — become owner, call `setPoolToClosed()` (`0x4abe11b4`), advance (`0xd547557b`), then `withdraw(token, 0)` (`0x90fb9dca`, 0 = entire balance) over 24 bots: 49.63 WETH + 3.49 ETH + 234,364 BUMP (~$150K)

**Incident summary:** 24 nearly-identical "MEV-bot" contracts all delegate to one shared implementation `0xB4ba49c919309ab66177aC7deCE4D5cD6ef714E7` (unverified). Its function with selector **`0xe7d25975`** — named `removeAdmin(...)` in the PoC — **rewrites the bot's owner/admin storage slots to caller-supplied addresses with no access-control check**. Once owner, the attacker calls three now-permitted functions per bot: `0x4abe11b4` (`setPoolToClosed()`), `0xd547557b` (state advance), and `0x90fb9dca(token, 0)` — `withdraw(token, amount)` where `amount = 0` means "send the bot's entire balance of `token`" (native ETH when token = address(0)) to the new owner.

Attack (Ethereum mainnet, fork at **18,552,866**, November 2023, tx `0x53eeab4447db331dbb47f93fd58a95d6faa230d559acde0687f8b5f5829e7a45`; attacker EOA `0x4e087743e8025012c4704a1953c87eeff1e6ef48`, contract `0x3763b7f83358171b1660ee209f327954cc463129`; representative victim `0xa2473460f86e1058bdd0A2C531B15534fD403d97`; Phalcon reference): the 4-call sequence looped over **24 victim bots**, sweeping RAIL, BBANK, USDT, BUMP, ETH, HOPR, ISP, FMT, MARSH, KEL, CELL, UNO, KINE, TXA, MoFi, ODDZ, swapping non-WETH/BUMP to WETH on Uni V2 → **49.63 WETH + 3.49255 ETH + 234,364.30 BUMP (~$150K)**.

**Loss: ~$150K across 24 bots.** Bug class: **missing access control on a privileged admin-takeover function (`removeAdmin`) → arbitrary asset withdrawal**.

| Field | Value |
|---|---|
| Date | Nov 2023 (fork at **18,552,866**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MEV-bot impl `0xB4ba49c919309ab66177aC7deCE4D5cD6ef714E7` via 24 proxies — `0xe7d25975` |
| Representative victim | `0xa2473460f86e1058bdd0A2C531B15534fD403d97` |
| Attacker | EOA `0x4e087743…ef48` / contract `0x3763b7f8…3129` |
| Attack tx | `0x53eeab4447db331dbb47f93fd58a95d6faa230d559acde0687f8b5f5829e7a45` |
| Loss | **49.63 WETH + 3.49 ETH + 234,364 BUMP (~$150K)** |
| Bug class | Public `removeAdmin()` takeover |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MEV_0xa247_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MEV_0xa247_exp" (rewrite)

`removeAdmin` → 3 calls per bot × 24 → sweep → **49.63 WETH + 3.49 ETH + 234,364 BUMP**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-MEV_0xa247_exp` forks Ethereum at block **18,552,866**:

- PoC: 24 bots; **49.63 WETH + 3.49255 ETH + 234,364.30 BUMP** (tx `0x53eeab44…7a45`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-owner-check`.
