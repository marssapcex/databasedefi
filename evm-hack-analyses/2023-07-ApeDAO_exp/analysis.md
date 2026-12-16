# 2023-07 — ApeDAO (APE2): permissionless `goDead()` burns APEDAO straight out of the AMM pair then `sync()`s — an un-compensated one-sided reserve deletion that breaks `x·y = k`; a 16× `transfer → skim` loop pumps the burn counter `amountToDead` to 3,716.10 for free, and one swap pulls 26,522.88 BUSDT: +7,522.88

**Incident summary:** **`APE2`** (`0xB47955B5B7EAF49C815EBc389850eb576C460092`, Solidity v0.8.4, optimizer 200 runs) is a fee-on-transfer "dividend" token with two composable flaws:
1. **`goDead()` is permissionless and burns APEDAO directly out of the AMM pair** (`0xee2a9D05B943C1F33f3920C750Ac88F74D0220c3`) and then calls `pair.sync()` (lines 614-620) — an *un-compensated* deletion of one side of the pool, with no matching BUSDT outflow, **breaking the constant-product invariant** in the burner's favor;
2. the burn amount `amountToDead` is attacker-controllable through the sell tax — every sell adds `amountx * 20 / 100` (lines 606-611) — and can be **pumped for free** by transferring APEDAO into the pair and immediately calling `skim()` to get almost all of it back (~20% of the moved amount per round).

Attack (BSC, block **30,072,293**, 18 July 2023, tx `0x8d35dfd9968ce61fb969ffe8dcc29eeeae864e466d2cb0b7d26ce63644691994`; attacker EOA `0x10703f7114dce7beaf8d23cde4bf72130bb0f56a`, contract `0x45aa258ad08eeeb841c1c02eca7658f9dd4779c0`; 19,000 BUSDT flash across five chained DODO DPP pools):
1. buys ~2,357 APEDAO, draining the pool's APEDAO reserve from 4,970 → 2,614;
2. a **16-iteration `transfer → skim` loop** ratchets `amountToDead` to **3,716.10 APEDAO** while recovering the tokens;
3. **`goDead()`** burns 3,716.10 APEDAO out of the pair (which held 3,740.09), collapsing the APEDAO reserve to **23.98** while the BUSDT reserve stays at **27,993.45**;
4. **sells a small APEDAO bag** (433.66 APEDAO + 1,001 BUSDT seed) into the degenerate pool and pulls **26,522.88 BUSDT**; net **+7,522.88 BUSDT**.

**Loss: ~7,522.88 BUSDT (~$7.5K).** Bug class: **broken AMM invariant via a permissionless, un-compensated pool-reserve burn + skim-based tax amplification**.

| Field | Value |
|---|---|
| Date | July 18, 2023 (block **30,072,293**) |
| Chain / block | BSC |
| Vulnerable contract | `APE2` `0xB47955B5B7EAF49C815EBc389850eb576C460092` (v0.8.4, opt 200) — `goDead()` |
| Victim pool | APEDAO/BUSDT pair `0xee2a9D05B943C1F33f3920C750Ac88F74D0220c3` |
| Attacker | EOA `0x10703f71…f56a` / contract `0x45aa258a…79c0` |
| Attack tx | `0x8d35dfd9968ce61fb969ffe8dcc29eeeae864e466d2cb0b7d26ce63644691994` |
| Loss | **+7,522.88 BUSDT** |
| Bug class | Permissionless `goDead()` pool burn + `skim` tax pump |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ApeDAO_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ApeDAO_exp" (rewrite)

`goDead()` burns pair-held APEDAO and `sync()`s. 19,000 BUSDT flash → buy → 16× transfer/skim to inflate `amountToDead` → `goDead()` → reserve to 23.98 → swap out **26,522.88 BUSDT**, net **+7,522.88**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-ApeDAO_exp` forks BSC at block **30,072,293**:

- PoC: 19,000 BUSDT DODO flash → 16× skim loop → `goDead()` → swap → **+7,522.88 BUSDT** (tx `0x8d35dfd9…1994`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/spot-price · vuln/defi/slippage`.
