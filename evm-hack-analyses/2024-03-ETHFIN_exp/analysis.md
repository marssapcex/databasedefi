# 2024-03 — ETHFIN: `doBuyback()` is permissionless **and** gated only by a holder-count threshold — meet it and force the contract to market-buy ETHFIN with its `BuybackPotBNB` reserve at a price the attacker manipulates — drain ~2.13 BNB from the pot

**Incident summary:** **`EthernalFinanceII`** (ETHFIN token, `0x17Bd2E09fA4585c15749F40bb32a6e3dB58522bA`, Solidity `^0.8.6`) keeps an internal **`BuybackPotBNB`** reserve (≈6.58 BNB pre-attack) funded from trading fees, spent by **`doBuyback()`** to market-buy ETHFIN on the ETHFIN/WBNB PancakeSwap pair (`0x3544DA62afB297b5cE9DA14845C89b96D376D98C`). The function is **`public`** — no access control — and its only gate is a **holder-count** threshold, so the attacker can satisfy the threshold, trigger the buyback, and sell into the price impact it creates: a missing access control on a price-moving privileged function combined with a permissionless holder-count gate.

Attack (BSC, block **37,400,485**, **Mar 29, 2024**, tx `0xfe031685d84f3bae1785f5b2bd0ed480b87815c3f23ce6ced73b8573b7e367c6`; attacker EOA `0x52e38d496f8d712394d5ed55e4d4cdd21f1957de`, contract `0x11bfd986299bb0d5666536e361f312198e882642`):
1. manipulates the holder count to clear the gate;
2. calls `doBuyback()` so the token contract spends its pot buying ETHFIN from the pair, pushing the price up;
3. sells the attacker's ETHFIN into that artificial demand;
4. repeats / sizes the trade to drain **~2.13 BNB (~$1.24K)** from the `BuybackPotBNB` reserve.

**Loss: ~2.13 BNB (~$1.24K).** Bug class: **missing access control on a price-moving privileged function (`doBuyback`) + permissionless holder-count gate**.

| Field | Value |
|---|---|
| Date | Mar 29, 2024 (block **37,400,485**) |
| Chain / block | BSC |
| Vulnerable contract | `EthernalFinanceII` `0x17Bd2E09fA4585c15749F40bb32a6e3dB58522bA` |
| Victim pool / pot | ETHFIN/WBNB pair `0x3544DA62afB297b5cE9DA14845C89b96D376D98C` + `BuybackPotBNB` (~6.58 BNB) |
| Attacker | EOA `0x52e38d49…57de` / contract `0x11bfd986…2642` |
| Attack tx | `0xfe031685d84f3bae1785f5b2bd0ed480b87815c3f23ce6ced73b8573b7e367c6` |
| Loss | **~2.13 BNB** |
| Bug class | Public `doBuyback` + holder-count gate |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ETHFIN_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ETHFIN_exp" (rewrite)

Satisfy holder-count gate → public `doBuyback()` buys ETHFIN at manipulated price → sell → **~2.13 BNB** from pot.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-ETHFIN_exp` forks BSC at block **37,400,485**:

- PoC: **~2.13 BNB** (~$1.24K) drained from `BuybackPotBNB` (tx `0xfe031685…67c6`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
