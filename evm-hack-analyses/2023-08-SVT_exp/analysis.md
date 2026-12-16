# 2023-08 — SVT: the custom pool's `buy()`/`sell()` pricing does **not preserve a constant product** — flash 600,296.10 BUSD from DODO, buy 6,946,871 SVT in two calls, sell back in two calls for 998,078.59 BUSD: +397,782.49 BUSD as `k` collapses 5.00e12 → 1.64e12

**Incident summary:** The SVT trading pool (`0x2120F8F305347b6aA5E5dBB347230a8234EB3379`, unverified) is a custom AMM exposing `buy(uint256 busdAmount)` and `sell(uint256 svtAmount)` for SVT (`0x657334B4FF7bDC4143941B1F94301f37659c6281`, unverified) against BUSD-T (`0x55d398326f99059fF775485246999027B3197955`). Its pricing does **not** preserve a constant product: buying SVT is cheap and selling it back is rich in the same pool-state region. SVT is a tax token (fees to treasury `0xF037A9F7…0B04`) but the tax doesn't protect the pool.

Attack (BSC, block **31,178,238** (PoC forks 31,178,237), August 2023, tx `0xf2a0c957fef493af44f55b201fbc6d82db2e4a045c5c856bfe3d8cb80fa30c12`; attacker uses DODO DPPOracle `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` as a fee-free flash loan; analysis ref Phalcon):
1. flash-borrows **600,296.10 BUSD** from DODO DPPOracle;
2. **buys SVT twice** (~300,148 BUSD each) → **6,946,871 SVT** at an effective 0.055 → 0.200 BUSD/SVT;
3. **sells twice** (`sell(1,502,483)` then `sell(3,375,520)`) → **998,078.59 BUSD** at 0.378 then 0.127 BUSD/SVT;
4. repays → **+397,782.49 BUSD**; the invariant `k = reserveSVT · reserveBUSD` collapses **5.00e12 → 1.64e12** across the four trades — that leakage is the stolen value.

**Loss: ~397,782 BUSD.** Bug class: **broken/non-constant-product AMM pricing — asymmetric buy vs. sell price enables a profitable round-trip draining the quote reserve**.

| Field | Value |
|---|---|
| Date | August 2023 (fork block **31,178,238**) |
| Chain / block | BSC |
| Vulnerable contract | SVT pool `0x2120F8F305347b6aA5E5dBB347230a8234EB3379` (unverified) |
| Victim token / quote | SVT `0x657334B4…6281`; BUSD-T `0x55d39832…7955` |
| Flash-loan source | DODO DPPOracle `0xFeAFe253…d681` |
| Attack tx | `0xf2a0c957fef493af44f55b201fbc6d82db2e4a045c5c856bfe3d8cb80fa30c12` |
| Loss | **+397,782.49 BUSD** |
| Bug class | Non-constant-product pricing round-trip |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SVT_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SVT_exp" (rewrite)

600,296.10 BUSD flash → 2 buys (6,946,871 SVT) → 2 sells (998,078.59 BUSD) → **+397,782.49 BUSD**; k 5.00e12 → 1.64e12.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-SVT_exp` forks BSC at block **31,178,237**:

- PoC: total spent on buys **600,296.11**, received from sells **998,078.59**, final **397,782.49** (tx `0xf2a0c957…0c12`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/price-calculation`.
