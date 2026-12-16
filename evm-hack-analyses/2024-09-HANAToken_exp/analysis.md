# 2024-09 — HANA Token (ETH): the auto-liquidation `swapTokensForEth(...)` sells the contract's own accumulated tax **into the same UniswapV2 pool at the in-tx spot price** with `amountOutMin = 0` — flash 200.15M HANA, dump 71.1M to crash price, top the contract's balance up to `_taxSwapThreshold` (100M) with a plain transfer, sell 100M to trip the auto-swap: it also dumps its own 100M into the depressed pool: 0.10833 ETH (~$283)

**Incident summary:** **HANA** (`0xB3912b20b3aBc78C15e85E13EC0bF334fbB924f7`, Ethereum, Solidity v0.8.25, optimizer 200) is a Shiba-style tax token (9 decimals, 10B supply): buy/sell tax is siphoned into the contract's own balance (HANA.sol:296-299; sell tax starts at `_initialSellTax = 20%` until `_buyCount > _reduceSellTaxAt`, 140-146, 264-266), and when the contract's HANA balance exceeds `_taxSwapThreshold` (100,000,000 HANA) *and* the current transfer is a sell (`marketPair[to] == true`), it auto-liquidates up to `_maxTaxSwap` (100M HANA). The flaw: `swapTokensForEth(...)` (310-322) sells those tokens **into the same UniswapV2 pool, at the spot price in effect during the attacker's transaction**, with **`amountOutMin = 0`** (315-321). The contract held **~70.97M HANA** of tax; the balance trigger is attacker-writable via a plain transfer.

Attack (Ethereum mainnet, block **20,827,436**, **Sep 25, 2024**, tx `0xe8cee3450545a865b4a8fffd93938ae93429574dc8e01b02bc6a02f2f4490e4e`; attacker EOA `0x7248939f65bdd23Aab9eaaB1bc4A4F909567486e`, contract `0xBdb0bc0941BA81672593Cd8B3F9281789F2754D1`; flash source V3 HANA/WETH pool `0xf3cB07A3e57bf69301c3A51D8aC87427c53Aa357`):
1. **flash-borrows 200.15M HANA**;
2. **dumps ~71.1M HANA** into the V2 pair (`0xE7b4e528308c84FD6698906b6224615E9e30d236`), crashing the price;
3. **tops up** the HANA contract's balance to exactly the 100M `_taxSwapThreshold` with a plain `transfer`, arming the auto-swap;
4. **sells 100M HANA** to the pair — the single sell trips the auto-swap, so the contract also dumps **another 100M of its own HANA** into the already-depressed pool with zero slippage guard, for a pittance of ETH to the tax wallet;
5. **buys back** enough HANA to repay the flash loan, withdraws leftover WETH: gross 12.41154 WETH, remaining 0.11246 — net **0.10833 ETH (~$283)** (small because thin pool / ~71M tax); the mechanism is a clean repeatable leak.

**Loss: ~$283 (0.10833 ETH).** Bug class: **token tax-swap logic dumps the contract's own balance into a flash-loan-manipulated pool at a price the attacker controls**.

| Field | Value |
|---|---|
| Date | Sep 25, 2024 (block **20,827,436**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | HANA `0xB3912b20b3aBc78C15e85E13EC0bF334fbB924f7` (v0.8.25) |
| Victim pool | HANA/WETH V2 pair `0xE7b4e528308c84FD6698906b6224615E9e30d236` |
| Flash source | V3 HANA/WETH pool `0xf3cB07A3e57bf69301c3A51D8aC87427c53Aa357` |
| Attacker | EOA `0x7248939f…486e` / contract `0xBdb0bc09…54D1` |
| Attack tx | `0xe8cee3450545a865b4a8fffd93938ae93429574dc8e01b02bc6a02f2f4490e4e` |
| Loss | **0.10833 ETH (~$283)** |
| Bug class | Forced tax-swap self-dump |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HANAToken_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HANAToken_exp" (rewrite)

Crash price → top up contract tax balance to threshold → sell trips zero-slippage 100M auto-swap → buy back cheap.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-HANAToken_exp` forks Ethereum at block **20,827,436**:

- PoC: flash 200.15M HANA; contract held 70,973,627 HANA; gross 12.41154 WETH, remaining 0.11246 (tx `0xe8cee345…0e4e`).
- Registry notes: classes `vuln/defi/sandwich-attack · vuln/oracle/spot-price`.
