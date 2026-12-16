# 2023-12 — Elephant Money `sweep()`: permissionless buyback pulls 193,615 BUSD from the Treasury and buys ELEPHANT through `getAmountsOut` — the **instantaneous spot quote** of the BUSD/WBNB and WBNB/ELEPHANT pairs; flash 5.44M BUSD, dump into BUSD/WBNB to skew the quote, call `sweep()`, unwind: +114,385.96 BUSD

**Incident summary:** Elephant Money's `ElephantStatus` (`0x8Cf0A553aB3896e4832ebCC519a7A60828AB5740`, **unverified**) sits behind `Elephant.sweep()`, which anyone can call: it pulls BUSD collateral from the protocol **`Treasury`** (`0xCb5a02BB3a38e92E591d323d6824586608cE8cE4`, whose `withdraw` is whitelisted for the sweep contract, Treasury.sol:198-200) and **buys ELEPHANT on the open market** through PancakeSwap, sizing and routing via `PancakeRouter.getAmountsOut(...)` along the `BUSD → WBNB → ELEPHANT` path — an **instantaneous spot quote** off live reserves of the BUSD/WBNB pair (`0x58F876857a02D6762E0101BB5C46A8C1ED44Dc16`) and the WBNB/ELEPHANT pair. ELEPHANT (`0xE283D0e3B8c102BAdF5E8166B73E02D96d92F688`, v0.6.12) is a reflection/FoT token (5% tax + 5% liquidity, lines 927-931).

Attack (BSC, block **34,114,760**, **Dec 6, 2023**, tx `0xd423ae0e95e9d6c8a89dcfed243573867e4aad29ee99a9055728cbbe0a523439`; attacker EOA `0xbbcc139933d1580e7c40442e09263e90e6f1d66d`, contract `0x69bd13f775505989883768ebd23d528c708d6bcf`):
1. **flash-borrows ~5.44M BUSD** from four PancakeSwap-V3 BUSD pairs;
2. **dumps all 5.44M BUSD → WBNB** into the BUSD/WBNB pool, nearly doubling its BUSD reserve and crashing the WBNB-per-BUSD spot price;
3. **calls `Elephant.sweep()`**: with the pool distorted, the buyback withdraws **193,615 BUSD** from the Treasury and pushes it through the manipulated route;
4. swaps its WBNB back to BUSD, repays the loans + fees → **+114,385.96 BUSD** (~$114K; DeFiHackLabs header cites ~$165K total).

**Loss: ~$114K–$165K (114,385.96 BUSD this tx).** Bug class: **spot-price (AMM-reserve) oracle manipulation + permissionless buyback trigger**.

| Field | Value |
|---|---|
| Date | Dec 6, 2023 (block **34,114,760**) |
| Chain / block | BSC |
| Vulnerable contract | `ElephantStatus` `0x8Cf0A553aB3896e4832ebCC519a7A60828AB5740` (unverified) |
| Funds source | `Treasury` `0xCb5a02BB3a38e92E591d323d6824586608cE8cE4` (193,615.31 BUSD spent) |
| Manipulated oracle pool | BUSD/WBNB pair `0x58F876857a02D6762E0101BB5C46A8C1ED44Dc16` |
| Token | ELEPHANT `0xE283D0e3B8c102BAdF5E8166B73E02D96d92F688` (v0.6.12) |
| Attacker | EOA `0xbbcc1399…d66d` / contract `0x69bd13f7…6bcf` |
| Attack tx | `0xd423ae0e95e9d6c8a89dcfed243573867e4aad29ee99a9055728cbbe0a523439` |
| Loss | **+114,385.96 BUSD** |
| Bug class | Spot-quote `sweep()` buyback manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ElephantStatus_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ElephantStatus_exp" (rewrite)

5.44M BUSD flash → dump BUSD/WBNB → `sweep()` spends 193,615 BUSD at skewed quote → unwind → **+114,385.96 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-ElephantStatus_exp` forks BSC at block **34,114,760**:

- PoC: 193,615.31 BUSD from Treasury; net **+114,385.96** (tx `0xd423ae0e…3439`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/access-control/missing-auth`.
