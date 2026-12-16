# 2024-04 — SATX (BSC): `_transfer` calls `destroyPoolToken()` **every time anyone sends SATX to the pair** — it moves 2% of the pair's SATX balance to `dead` and `pair.sync()`s, deleting SATX from reserves with **no matching WBNB outflow** — time a transfer-to-pair to the 4-hour `lastHour` grid, `skim()` the excess, sell back: 49.34 WBNB

**Incident summary:** **`SATX`** (`0xFd80a436dA2F4f4C42a5dBFA397064CfEB7D9508`, BSC, Solidity v0.8.18, optimizer 1/200) is a tax/deflation token. Its `_transfer` override calls **`destroyPoolToken()`** (SATX.sol:949-957) **every time any holder transfers SATX *to* the liquidity pair** (`_isPairs[to]` branch, 1016-1018): it unconditionally moves **2% of the pair's current SATX balance to `dead`** and then calls **`pair.sync()`** — deleting SATX from the pair's reserves with **no matching WBNB outflow** and re-pricing the pair to accept that as the new reserve. The trigger is **permissionless and timing-cheap**: any user sending SATX to the pair trips it, and `lastHour` advances on a 4-hour wall-clock grid (`daySecond = 4 * 3600`), so an attacker can fire it on demand right after positioning the pool. (Ordinary trade tax is 2.99% + inviter fees, `_takeInviterFeeKt` 1077-1086; `swapAndLiquify` at 1064-1073.)

Attack (BSC, block **37,914,434**, **Apr 16, 2024** (block ts 1,713,283,732 UTC), tx `0x7e02ee7242a672fb84458d12198fae4122d7029ba64f3673e7800d811a8de93f`; attacker EOA `0xBEF24B94C205999ea17d2ae4941cE849C9114bfd`, contract `0x9C63d6328C8e989c99b8e01DE6825e998778B103`; SATX/WBNB pair `0x927d7adF1Bcee0Fa1da868d2d43417Ca7c6577D4`; flash 60 WBNB from WBNB/CAKE pair `0x0eD7e52944161450477ee417DE9Cd3a859b14fD0`):
1. **flash-swaps 60 WBNB** out of the WBNB/CAKE pair;
2. inside the callback **abuses `pair.swap()` + `skim()`** to first inflate the pair's WBNB reserve (sending 52 WBNB to "repay" a deliberately lopsided swap) while pulling half the SATX reserve out, then triggers a **transfer-to-pair** firing `destroyPoolToken()` — shrinking the SATX reserve without shrinking WBNB;
3. **`skim()`s the resulting excess SATX** out (the pair's real balance now sits above its freshly-shrunk reserve);
4. **sells the skimmed SATX** back into the mispriced pair for WBNB, repays 60.15 WBNB flash debt: net **≈ 49.34 WBNB (~$28K)** from 0.9 WBNB of its own.

**Loss: ~49.34 WBNB (~$28K).** Bug class: **broken AMM invariant via a permissionless, un-compensated reserve-shrink burn inside `_transfer`**.

| Field | Value |
|---|---|
| Date | Apr 16, 2024 (block **37,914,434**) |
| Chain / block | BSC |
| Vulnerable contract | `SATX` `0xFd80a436dA2F4f4C42a5dBFA397064CfEB7D9508` (v0.8.18) |
| Victim pool | SATX/WBNB pair `0x927d7adF1Bcee0Fa1da868d2d43417Ca7c6577D4` |
| Flash source | WBNB/CAKE pair `0x0eD7e52944161450477ee417DE9Cd3a859b14fD0` |
| Attacker | EOA `0xBEF24B94…4bfd` / contract `0x9C63d632…B103` |
| Attack tx | `0x7e02ee7242a672fb84458d12198fae4122d7029ba64f3673e7800d811a8de93f` |
| Loss | **+49.34 WBNB** |
| Bug class | Permissionless pool burn + `sync` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SATX_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SATX_exp" (rewrite)

Flash 60 WBNB → lopsided swap + transfer-to-pair `destroyPoolToken()` (2% burn + `sync`) → `skim` → sell → **+49.34 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-SATX_exp` forks BSC at block **37,914,434**:

- PoC: flash 60 WBNB (+0.15 fee); net **≈ +49.34 WBNB** (tx `0x7e02ee72…e93f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
