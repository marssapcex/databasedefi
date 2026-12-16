# 2023-10 — ZS: sells accumulate into a public `Burnamount` counter, and **`destory_pair_amount()` is public with no access control** — it burns `Burnamount` ZS straight out of the pair's balance and calls `pair.sync()`; flash 16.34M BUSD-T, arrange the pool's ZS reserve to equal the pending burn, wipe it to 1 wei, dump the bag: 14,026.76 BUSD-T

**Incident summary:** **`ZS`** (`0x12b3B6b1055B8Ad1aE8F60a0B6C79A9825Bcb4bC`, Solidity `^0.8.10`) is a fee-on-transfer token: buys 3%, sells accumulate the sold amount into a public counter `Burnamount` (lines 1500). **`destory_pair_amount()`** (lines 1553-1563) **burns `Burnamount` ZS directly out of the PancakeSwap pair's balance and calls `pair.sync()`** — an uncompensated removal of one side of the reserves — and is declared `public` with **no access control** (line 1553). There is also a per-user daily sell limit (0.5% of balance; lines 1488-1499).

Attack (BSC, fork at **32,429,591**, **8 October 2023**, txs `0xe2e87090f47c82eed3697297763edfad8e9689d2da7a4325541087d77432f54f` and `0xbc88aa6057f9da6f88e28bc908baad111ae7545e69fb0c90fbdfd485c9e72192`; attacker EOA `0x7ccf451d3c48c8bb747f42f29a0cde4209ff863e`, contract `0xa905ff8853edc498a2acddfdfac4a56c2c599930`; pair `0x162888d39Cfb0990699aD1EA252521b2982ad690`; flash from BUSD-T/USDC V3 `0x4f31Fa98…40Eb`):
1. buys ZS through the router (≈196.27M ZS held);
2. **flash-borrows 16,339,183.76 BUSD-T** from the V3 pair;
3. swaps so the pool's ZS reserve sits at ≈ the pending `Burnamount` (267,056.75 ZS);
4. calls **`ZS.destory_pair_amount()`** → `_burn(pair, 267,056.75 ZS)` + `sync()` wipes the pool's ZS reserve to **1 wei** while **16,360,380.11 BUSD-T** stays;
5. sells its ZS bag into the degenerate pool, repays flash + 8,169.59 fee → **+14,026.76 BUSD-T (~$14K)**.

**Loss: ~$14,026 (14,026.76 BUSD-T).** Bug class: **broken AMM invariant via a permissionless, un-compensated reserve burn**.

| Field | Value |
|---|---|
| Date | Oct 8, 2023 (fork at **32,429,591**) |
| Chain / block | BSC |
| Vulnerable contract | `ZS` `0x12b3B6b1055B8Ad1aE8F60a0B6C79A9825Bcb4bC` (`destory_pair_amount`) |
| Victim pool | ZS/BUSD-T pair `0x162888d39Cfb0990699aD1EA252521b2982ad690` |
| Attacker | EOA `0x7ccf451d…863e` / contract `0xa905ff88…9930` |
| Attack txs | `0xe2e87090…f54f`, `0xbc88aa60…2192` |
| Loss | **+14,026.76 BUSD-T** |
| Bug class | Public `destory_pair_amount()` burn + sync |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ZS_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ZS_exp" (rewrite)

16.34M BUSD-T flash → pool ZS = pending Burnamount → public burn + sync → reserve 1 wei → drain → **14,026.76 BUSD-T**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-ZS_exp` forks BSC at block **32,429,591**:

- PoC: 16,339,183.76 BUSD-T flash, 8,169.59 fee; pool 16,360,380.11 BUSD-T; net **14,026.76** (tx `0xe2e87090…f54f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
