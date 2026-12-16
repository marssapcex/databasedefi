# 2022-11 — Annex Finance `Liquidator`: the flash-swap callback accepts any caller and any `sender`, so a fabricated pair + `sender` makes the bot self-approve and self-transfer its 7.2224 WBNB

**Incident summary:** **Annex Finance's `Liquidator`** `0xe65E970F065643bA80E5822edfF483A1d75263E3` (Solidity v0.6.12, optimizer 200 runs) — a Compound-fork liquidation bot holding accumulated WBNB revenue — was drained on **~18 November 2022** (BSC, fork block **23,165,446**, tx `0x3757d177482171dcfad7066c5e88d6f0f0fe74b28f32e41dd77137cad859c777`) of its **entire 7.2224 WBNB** balance. The bug: **missing flash-swap callback authentication** — the `pancakeCall`/flash-swap callback trusts the **`sender`** argument and the **caller pair** without validation. An attacker calls the `Liquidator` directly with a fabricated pair (their own contract answering `token0()`/`token1()`) and `sender = attacker`, and the bot's callback logic performs a **self-approval and self-transfer of the contract's funds** to the attacker-chosen recipient.

AnciliaInc flagged the incident (`twitter.com/AnciliaInc/status/1593690338526273536`). The attack needed only working capital — a free **DODO `DPPOracle`/DVM flash loan** `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` — because the real bug is unauthenticated callback, not leverage. **Loss: 7.2224 WBNB drained from the `Liquidator` contract (its entire WBNB balance at the fork block).** Bug class: **missing flash-swap callback authentication (untrusted `sender` + arbitrary attacker-controlled pair) → self-approval & self-transfer of contract funds**.

| Field | Value |
|---|---|
| Date | ~18 November 2022 (fork block **23,165,446**) |
| Chain / block | BSC |
| Vulnerable contract | `Liquidator` `0xe65E970F065643bA80E5822edfF483A1d75263E3` (v0.6.12, optimizer 200) — unauthenticated flash-swap callback |
| Victim | The `Liquidator` itself (Annex Finance Compound-fork liquidation bot holding WBNB revenue) |
| Flash-loan source | DODO `DPPOracle` / DVM `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` (free, working capital only) |
| Attacker | exploit run from the PoC test contract; live attack tx below |
| Attack tx | `0x3757d177482171dcfad7066c5e88d6f0f0fe74b28f32e41dd77137cad859c777` |
| Loss | **7.2224 WBNB** |
| Bug class | Missing flash-swap callback authentication (untrusted `sender` + attacker-controlled pair) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Annex_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **Ancilia Inc.** — alert on the Annex Liquidator exploit — <https://twitter.com/AnciliaInc/status/1593690338526273536>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Annex_exp" (rewrite)

The `Liquidator` contract is a Compound-fork liquidation bot whose flash-swap callback is meant to be invoked by a real pair after the bot calls `swap()`. **The callback never checks that `msg.sender` is a genuine pair, nor that `sender` is the bot itself.** So the attacker calls the callback directly: their own contract acts as `msg.sender`, exposes `token0()`/`token1()` returning the victim token, passes `sender = attacker`, and the bot's logic then **approves / transfers its own WBNB** to the attacker's chosen recipient. Result: the `Liquidator`'s **7.2224 WBNB** — everything it held — leaves in one tx.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-Annex_exp` forks BSC at block **23,165,446**:

- PoC: call `Liquidator.pancakeCall`-style callback with `sender = attacker` and a fabricated pair → the bot self-approves/self-transfers **7.2224 WBNB** (tx `0x3757d177…c777`). A free DODO flash loan supplies working capital.
- Registry notes: `Liquidator` Solidity v0.6.12, optimizer 200 runs; bug class "missing flash-swap callback authentication (untrusted `sender` + arbitrary attacker-controlled pair) → self-approval & self-transfer of contract funds".
