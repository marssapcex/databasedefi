# 2025-08 — PDZ / "TB Build" (BSC): `burnToHolder` sizes the BNB reward with a **spot `getAmountsOut(amount, [PDZ, WBNB])`** quote — flash-borrow 10 WBNB, buy PDZ to pump the quote, burn PDZ to claim inflated BNB, withdraw and repay: 3.3 BNB

**Incident summary:** The PDZ ecosystem has a "burn-to-earn" mechanic. `TOKENbnb` ("TB Build", `0x664201579057f50D23820d20558f4b61bd80BDda`, BSC, v0.8.13 optimizer 200) is the `burnHolder` of the `PDZ` token (`0x50F2B2a555e5Fa9E1bb221433DbA2331E8664A69`). A user calls **`TOKENbnb.burnToHolder(amount, _invitation)`** (TOKENbnb.sol:1331-1350): their PDZ goes to the dead address and they are credited a BNB reward equal to **whatever `amount` PDZ is worth right now**, measured by asking PancakeSwap: `deserved = uniswapRouter.getAmountsOut(amount, path)[path.length - 1];` — the **instantaneous, flash-manipulable pool price** (spot-price oracle / price manipulation / flash loan). `PDZ` forwards the BNB via its privileged `burnToholder(to, amount, balance)` (:1142-1152) out of PDZ's own BNB balance; the attacker then calls `receiveRewards()`.

Attack (BSC, fork block **57,744,490** (fork at attack block − 1), **Aug 2025**, tx `0x81fd00eab3434eac93bfdf919400ae5ca280acd891f95f47691bbe3cbf6f05a5`; attacker EOA `0x48234fb95d4d3e5a09f3ec4dd57f68281b78c825`, contract `0x1dffe35fb021f124f04d1a654236e0879fa0cb81`; PDZ/WBNB pair `0x231d9e7181E8479A8B40930961e93E7ed798542C`, also the flash source):
1. flash-borrows **10 WBNB** from the PDZ/WBNB pair via `swap()`;
2. buys PDZ with all 10 WBNB — pumping the pool's PDZ→WBNB quote;
3. calls **`burnToHolder(amount)`** at the inflated price — `deserved` far exceeds what the attacker paid; PDZ forwards BNB to TB Build, which credits the attacker;
4. calls `receiveRewards()` to withdraw the inflated BNB reward;
5. sells leftover PDZ, repays **10.25 WBNB** flash; net **+3.3 BNB** (protocol loss 3.3 BNB).

**Loss: 3.3 BNB.** Bug class: **price-oracle manipulation — reward sized from a spot AMM quote (`getAmountsOut`)**.

| Field | Value |
|---|---|
| Date | Aug 2025 (fork block **57,744,490**) |
| Chain / block | BSC |
| Vulnerable contract | `TOKENbnb` (TB Build) `0x664201579057f50D23820d20558f4b61bd80BDda` (v0.8.13) |
| Co-victim | `PDZ` `0x50F2B2a555e5Fa9E1bb221433DbA2331E8664A69` |
| Liquidity/flash | PDZ/WBNB pair `0x231d9e7181E8479A8B40930961e93E7ed798542C` |
| Attacker | EOA `0x48234fb9…c825` / contract `0x1dffe35f…0cb81` |
| Attack tx | `0x81fd00eab3434eac93bfdf919400ae5ca280acd891f95f47691bbe3cbf6f05a5` |
| Loss | **3.3 BNB** |
| Bug class | Spot-quote reward inflation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-PDZ_exp/PDZ_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "PDZ_exp" (rewrite)

Flash 10 WBNB → buy PDZ (pump quote) → `burnToHolder` credits inflated BNB → `receiveRewards` → repay 10.25 → +3.3 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-PDZ_exp` forks BSC at block **57,744,490**:

- PoC: repay 10.25 WBNB; **+3.3 BNB** (tx `0x81fd00ea…05a5`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
