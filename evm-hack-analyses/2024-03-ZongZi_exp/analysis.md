# 2024-03 — ZongZi/ZZF (BSC): `burnToHolder(amount)` prices a burn with the **spot** `getAmountsOut(amount, [ZONGZI, WBNB])` on the pair, lets the ZONGZI contract pay that much BNB, and credits the caller `canRewards = balanceOf(addr) − burnAmount[addr]` — crash the ZONGZI price with a flash loan to over-value the burn, burn, `receiveRewards`: drain 383.44 WBNB from the token contract's BNB

**Incident summary:** **`ZZF`** (ZongZiFa reward/burn manager, `0xB7a254237E05cccA0a756f75FB78Ab2Df222911b`, Solidity v0.8.0, optimizer 1) is a "burn ZONGZI tokens, receive BNB" reward contract, composed with the **`ZONGZI`** fee-on-transfer token (`0xBB652D…`, holds accumulated BNB from sell-tax swaps and exposes privileged `zongziToholder(to, amount, balance)` — burn `amount` ZONGZI from `to` and transfer `balance` BNB to the holder, gated only by `msg.sender == zongziHolder`, ZONGZI.sol:1204-1213). `ZZF.burnToHolder(amount)` converts the burn size into BNB with the router's **`getAmountsOut(amount, [ZongZi, WBNB])` at the current spot reserves** (ZZF.sol:1342-1346), then credits the caller ZZF-side reward tokens equal to that BNB amount (1352-1365). Both sides are attacker-controlled: the **price** comes from an AMM pair the attacker flash-moves, and the **reward** `canRewards` = `balanceOf(addr) - burnAmount[addr]` (1307-1310) where `burnAmount` is set by the very `burnToHolder` call the attacker just made.

Attack (BSC, **Mar 25, 2024**, tx `0x247f4b3dbde9d8ab95c9766588d80f8dae835129225775ebd05a6dd2c69cd79f`; attacker EOA `0x2c42824eF89d6Efa7847d3997266B62599560A26`, contract `0x0bd0D9BA4f52dB225B265c3Cffa7bc4a418D22A9`):
1. flash-loans **1,904.35 WBNB** from the BUSDT/WBNB pair;
2. uses a `Helper` contract to **crash the ZONGZI price** in the WBNB/ZONGZI pair (buy WBNB out → pool holds far more WBNB per ZONGZI), so `getAmountsOut` over-values ZONGZI in BNB;
3. calls `ZZF.burnToHolder` with the attacker's ZONGZI — the inflated quote makes the "deserved" BNB enormous and the ZONGZI contract hands that BNB to `ZZF`, crediting the attacker a giant reward;
4. `ZZF.receiveRewards` pulls the BNB out; swaps back to WBNB, repays the flash loan + 0.26% fee;
5. keeps **383.4389 WBNB (~$223K)** — the ZONGZI contract's BNB reserve.

**Loss: 383.44 WBNB (~$223K).** Bug class: **price-manipulation via flash loan + reward accounting trusting a manipulable AMM spot price (`getAmountsOut`) without an oracle/slippage guard**.

| Field | Value |
|---|---|
| Date | Mar 25, 2024 |
| Chain / block | BSC |
| Vulnerable contract | `ZZF` `0xB7a254237E05cccA0a756f75FB78Ab2Df222911b` (v0.8.0) |
| Victim | `ZONGZI` token contract BNB balance |
| Attacker | EOA `0x2c42824e…0A26` / contract `0x0bd0D9BA…D22A9` |
| Attack tx | `0x247f4b3dbde9d8ab95c9766588d80f8dae835129225775ebd05a6dd2c69cd79f` |
| Loss | **+383.44 WBNB** |
| Bug class | Spot-price reward inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ZongZi_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ZongZi_exp" (rewrite)

Flash 1,904 WBNB → crash ZONGZI spot → `burnToHolder` over-priced → `receiveRewards` → **+383.44 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-ZongZi_exp` forks BSC at the attack block:

- PoC: flash 1,904.35 WBNB; net **+383.4389 WBNB** (tx `0x247f4b3d…d79f`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
