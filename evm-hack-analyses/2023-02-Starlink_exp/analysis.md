# 2023-02 — Starlink: reflective fee-on-transfer token vs PancakeSwap `skim`/`sync` — the pair's WBNB reserve (38.3598 WBNB) is emptied via skewed-balance `sync` and a dust-for-WBNB swap

**Incident summary:** **`StarlinkCoin`** (`0x518281F34dbf5B76e6cdd3908a6972E8EC49e345`) is a reflective / fee-on-transfer ERC20 paired with WBNB in PancakeSwap pair `0x425444dA1410940CFdfB6A980Bd16aA7a5376d6D`. Its reflection/fee accounting lets the pair's *reported* token balance diverge from its cached reserve; a caller can then use the pair's permissionless **`skim()` / `sync()`** to lock in the distorted reserve and swap dust for the WBNB side.

Attack (BSC, Feb 2023, tx `0x146586f05a4513136deab3557ad15df8f77ffbcdbd0dd0724bc66dbeab98a962`; flash sources 3 DODO V2 pools `0x0fe261ae…65F4`, `0x6098A563…B476`, `0xFeAFe253…d681`; attacker contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`): the PoC drains the pool's entire WBNB reserve — **38.359839689566733894 WBNB** — via the skewed-balance `sync` + dust-for-WBNB swap sequence.

**Loss: 38.359839689566733894 WBNB drained from the Starlink/WBNB pair (its entire WBNB reserve at the fork block).** Bug class: **reflective token fee accounting vs Pancake `skim`/`sync` reserve drain**.

| Field | Value |
|---|---|
| Date | Feb 2023 |
| Chain / block | BSC |
| Vulnerable contract | `StarlinkCoin` `0x518281F34dbf5B76e6cdd3908a6972E8EC49e345` |
| Victim pool | Starlink/WBNB pair `0x425444dA1410940CFdfB6A980Bd16aA7a5376d6D` |
| Flash sources | DODO V2 pools `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4`, `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476`, `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` |
| Attacker contract | `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0x146586f05a4513136deab3557ad15df8f77ffbcdbd0dd0724bc66dbeab98a962` |
| Loss | **38.359839689566733894 WBNB** |
| Bug class | Reflective token vs `skim`/`sync` reserve manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Starlink_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Starlink_exp" (rewrite)

`StarlinkCoin` is a reflective fee-on-transfer token. Its reflection accounting lets the WBNB/Starlink pair's reported token balance diverge from its cached reserve; the attacker flash-borrows across three DODO pools, skews the pair via the token's fee/reflection mechanics, commits the distorted balance with `sync()` and swaps dust Starlink for the WBNB side — **38.359839689566733894 WBNB**, the pool's entire WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-Starlink_exp` forks BSC (Feb 2023):

- PoC: 3 DODO flash loans → reflective-token reserve skew → `sync()` → dust-for-WBNB swap → **38.359839689566733894 WBNB** (tx `0x146586f0…a962`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition`.
