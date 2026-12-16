# 2024-02 — BurnsDeFi `BurnsBuild`: `burnToHolder(amount, invitation)` settles the BNB payout using **PancakeRouter's spot `getAmountsOut`** off live Burns/WBNB reserves — no TWAP, no cap; flash 250,000 BUSDT routed BUSDT→WBNB→Burns to park WBNB in the pair, call `burnToHolder` twice (50 BNB, then balance − 50 BNB), `receiveRewards`: 311.48 BNB + 64,309.63 BUSDT

**Incident summary:** **`BurnsBuild`** (`0x4fb9657Ac5d311dD54B37A75cFB873b127Eb21FD`, Solidity v0.8.23, opt 200) is a Safemoon-style reflection `burnsHolder` for **`BurnsDeFi`** ("Burns", `0x91f1d3C7ddB8d5E290e71f893baD45F16E8Bd7BA`, taxable ERC20: 2‰ burn + 1% marketing per transfer, auto-LP-burn; its `burnToholder(to, amount, balance)` is callable only by `burnsHolder`, contracts_BurnsDeFi.sol:303-316). `BurnsBuild.burnToHolder(amount, invitation)` lets a user "burn" Burns and receive **BNB** from the contract; the BNB owed is computed with **PancakeRouter's spot `getAmountsOut`** reading Burns/WBNB pair reserves at call time (contracts_burnsBuild.sol:664-674) — no TWAP, no sanity cap, no freshness check, so moving the pair reserves moves the settled price.

Attack (BSC, block **35,858,189**, **Feb 4, 2024**, tx `0x1d0af3a963682748493f21bf9e955ce3a950bee5817401bf2486db7a0af104b4`; attacker EOA `0xC9FBCf3EB24385491f73BbF691b13A6f8Be7C339`, contract `0xb5eebf73448e22ce6a556f848360057f6aadd4e7`; DODO DSP pool `0xD5F05644EF5d0a36cA8C8B5177FfBd09eC63F92F` flash of 250,000 BUSDT; manipulated pair Burns/WBNB `0x928cd66dFA268C69a37Be93BF7759dc8Ee676Bf8`; auxiliary BUSDT/WBNB `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`):
1. flash-borrows **250,000 BUSDT** and routes it BUSDT → WBNB → Burns, parking the borrowed liquidity inside the Burns/WBNB pair as extra WBNB (inflating "Burns in terms of BNB");
2. calls `burnToHolder` **twice** — once for `amountOut = 50 BNB`, once for `amountOut = address(Burns).balance − 50 BNB` — each minting a reward credit sized by the manipulated price and transferring BNB out of `BurnsBuild`;
3. `receiveRewards` pulls the credited BNB; repays the BUSDT from selling leftover Burns → **311.48 BNB (~$67K) + 64,309.63 BUSDT + 56,298.93 Burns** (~$67K).

**Loss: ~$67K.** Bug class: **manipulated-reserve AMM price oracle (spot `getAmountsOut` used for value settlement); classic flash-loan oracle manipulation**.

| Field | Value |
|---|---|
| Date | Feb 4, 2024 (block **35,858,189**) |
| Chain / block | BSC |
| Vulnerable contract | `BurnsBuild` `0x4fb9657Ac5d311dD54B37A75cFB873b127Eb21FD` (v0.8.23, opt 200) |
| Token / pool | Burns `0x91f1d3C7…d7BA`; Burns/WBNB pair `0x928cd66d…6Bf8` |
| Flash source | DODO DSP `0xD5F05644…F92F` (250,000 BUSDT) |
| Attacker | EOA `0xC9FBCf3E…C339` / contract `0xb5eebf73…d4e7` |
| Attack tx | `0x1d0af3a963682748493f21bf9e955ce3a950bee5817401bf2486db7a0af104b4` |
| Loss | **311.48 BNB (~$67K) + 64,309.63 BUSDT** |
| Bug class | Spot `getAmountsOut` settlement |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BurnsDefi_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BurnsDefi_exp" (rewrite)

250,000 BUSDT flash parked in Burns/WBNB → `burnToHolder` ×2 at skewed quote → 311.48 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-BurnsDefi_exp` forks BSC at block **35,858,189**:

- PoC: 311.48 BNB + 64,309.63 BUSDT + 56,298.93 Burns (tx `0x1d0af3a9…04b4`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
