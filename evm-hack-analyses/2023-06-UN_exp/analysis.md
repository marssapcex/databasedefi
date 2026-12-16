# 2023-06 — UN Token: on a buy (`from == swapPair`) the 7% tax is debited from the **pair's own balance** after `_update()` — reserve vs balance mismatch is harvestable via `skim()`, and repeated transfer + `skim` loops bleed the UN reserve 95K → 21K while BUSD stays at 59,365: +13,412.36 BUSD

**Incident summary:** **`UN`** (`0x1aFA48B74bA7aC0C3C5A2c8B7E24eB71D440846F`, Solidity v0.8.17, optimizer 200 runs) is a fee-on-transfer token whose `_transfer` override applies its tax **to the wrong account on the buy side**: when someone buys UN out of the registered `swapPair` (`0x5F739a4AdE4341D4AEe049E679095BcCbe904Ee1`, UN/BUSD), the `from == swapPair` branch (lines 810-816) routes 7% of the bought amount to fee wallets **by debiting the pair's balance** rather than the buyer's. The pair already did its constant-product math and `_update()`d reserves *before* this extra 7% moves, so the pair's recorded `reserve0` (UN) no longer matches its actual UN balance — a gap freely harvestable via PancakeSwap's `skim(to)`.

Attack (BSC, block **28,864,173**, 8 June 2023, tx `0xff5515268d53df41d407036f547b206e288b226989da496fda367bfeb31c5b8b`; DODO `DPPOracle` `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` flash 29,100 BUSD; attacker EOA `0xf84efa8a9f7e68855cf17eaac9c2f97a9d131366`, contract `0x98e241bd3be918e0d927af81b430be00d86b04f9`): repeatedly **transfers UN into the pair and immediately `skim()`s** — each hop's fee math keeps the pair's balance above its synced reserve, so each round returns *more* UN than needed to trigger it. The loop bleeds the pool's UN reserve from ~95K to ~21K while BUSD stays pinned at 59,365; one ordinary UN→BUSD swap then lifts **42,512 BUSD** out, repaying the flash loan → net **+13,412.36 BUSD**.

**Loss: ~$13,412 (13,412.36 BUSD).** Bug class: **fee-on-transfer charged against the AMM pair's *own* balance + `skim()`-extractable excess (broken AMM reserve accounting)**.

| Field | Value |
|---|---|
| Date | June 8, 2023 (block **28,864,173**) |
| Chain / block | BSC |
| Vulnerable contract | `UN` `0x1aFA48B74bA7aC0C3C5A2c8B7E24eB71D440846F` (v0.8.17, opt 200) |
| Victim pool | UN/BUSD pair `0x5F739a4AdE4341D4AEe049E679095BcCbe904Ee1` |
| Flash source | DODO `DPPOracle` `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` (29,100 BUSD) |
| Attacker | EOA `0xf84efa8a…1366` / contract `0x98e241bd…04f9` |
| Attack tx | `0xff5515268d53df41d407036f547b206e288b226989da496fda367bfeb31c5b8b` |
| Loss | **+13,412.36 BUSD** |
| Bug class | Fee charged to pair balance + `skim()` drain |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UN_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UN_exp" (rewrite)

Buy-side tax debits `swapPair`, desyncing balance and reserve. Flash 29,100 BUSD → transfer UN + `skim` loop (reserve 95K → 21K) → swap → **+13,412.36 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-UN_exp` forks BSC at block **28,864,173**:

- PoC: 29,100 BUSD flash → transfer/skim loop → 42,512 BUSD swap → **+13,412.36 BUSD** (tx `0xff551526…5b8b`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/incorrect-order-of-operations · vuln/logic/fee-calculation`.
