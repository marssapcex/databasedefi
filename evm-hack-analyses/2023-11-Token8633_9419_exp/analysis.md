# 2023-11 — Coin 9419 (V2/V3): the taxed token pokes two helpers, `autoAddLp()` and `autoSwapAndAddToMarketing()`, that anyone can call directly and loop — `autoAddLp()` **mints fresh 9419 from 0x0** and adds it one-sided to the V3/USDT pool (~1.025e28 9419 per call for ~100 USDT), then 900 looped repurchase swaps pump the attacker's 9419 balance: 1.1M flash, +26,362 USDT

**Incident summary:** **`Coin9419V3`** (`0x86335cb69e4E28fad231dAE3E206ce90849a5477`, Solidity v0.8.9, opt 1/200; sibling V2 `0x0cCa1055f3827b6D2f530d52c514E3699c98F3B9`) is a "tax token with DeFi features": on every taxed transfer it pokes `marketingAddress.autoAddLp()` (`_marketingAutoAddLp()`, lines 485-489) and `repurchaseAddress.autoSwapAndAddToMarketing()` (`_repurchase6827Pool()`, lines 494-498). Both helper functions (`0x128112aF…C438`, `0x11Cd2168…5Bd6`, `0x5F04143f…8A62`) are **permissionless and loopable**. In the trace `autoAddLp()` **mints fresh 9419 out of thin air** (`Transfer from 0x0`) and adds it one-sided to the V3/USDT pool — growing its 9419 reserve by `10,250,033,929,506 9419` (1.025e28) for ~100 USDT and refilling the marketing helper with ~869,378 9419 (8.69e23) per call; `autoSwapAndAddToMarketing()` repeatedly swaps the repurchase helper's 9419 into the pool and recycles it.

Attack (BSC, fork **33,545,074**, **2023-11-16**, tx `0xf6ec3c22b718c3da17746416992bac7b65a4ef42ccf5b43cf0716c82bffc2844`; attacker EOA `0xe9FAc789C947f364f53C3BC28bB6E9e099526468`, contract `0x87c75f8a69732bad999ce1fab464526856215c77`; pools V3/USDT `0x5b4D39f3…68C2` and V2/USDT `0x9a0Ccc75…0AAD`; migrant `0x5a522C94…28e6`):
1. takes a **1.1M USDT** flash loan (fee 110,000 → 1,100,110 repay);
2. hammers `autoAddLp()` **130×** to load the pool/helpers with minted 9419;
3. buys a giant block of 9419 from the pool cheaply;
4. drives it through the "Recovery" migrant + **900× `autoSwapAndAddToMarketing()`** loop to inflate its USDT value;
5. sells it back, repays → callback ends with 1,126,498.6 USDT, **26,362.09 USDT** forwarded to attacker EOA (~$52K marked).

**Loss: ~$52K (PoC net ≈ 26,362 USDT to EOA).** Bug class: **permissionless, loopable token-side AMM reserve manipulation (un-access-controlled `autoAddLp` mint+addLiquidity and `autoSwapAndAddToMarketing` repurchases)**.

| Field | Value |
|---|---|
| Date | 2023-11-16 (fork **33,545,074**) |
| Chain / block | BSC |
| Vulnerable contract | `Coin9419V3` `0x86335cb6…5477` (v0.8.9) / V2 `0x0cCa1055…F3B9` |
| Victim pools | V3/USDT `0x5b4D39f3…68C2`; V2/USDT `0x9a0Ccc75…0AAD` |
| Helpers | `autoAddLp` `0x128112aF…C438`; repurchase `0x11Cd2168…5Bd6` / `0x5F04143f…8A62` |
| Attacker | EOA `0xe9FAc789…6468` / contract `0x87c75f8a…5c77` |
| Attack tx | `0xf6ec3c22b718c3da17746416992bac7b65a4ef42ccf5b43cf0716c82bffc2844` |
| Loss | **~26,362 USDT net (~$52K marked)** |
| Bug class | Public loopable `autoAddLp` mint-side reserve inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Token8633_9419_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Token8633_9419_exp" (rewrite)

`autoAddLp()` ×130 mints+adds 9419 → buy cheap → 900× repurchase loop → dump → **+26,362 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-Token8633_9419_exp` forks BSC at block **33,545,074**:

- PoC: 1,126,498.6 USDT in callback; repay 1,100,110; net 26,362.09 to EOA (tx `0xf6ec3c22…2844`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/spot-price`.
