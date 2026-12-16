# 2025-12 — Ribbon Finance MarginPool (ETH): takeover of upgradeable **pricer proxies** via a `transferOwnership` registry → malicious impl writes `setExpiryPrice` inflated ×1e7 → OTM oTokens redeem as ITM: ~$2.7M

**Incident summary:** Legacy Ribbon/Opyn-style `MarginPool` (`0x3c212A044760DE5a529B3Ba59363ddeCcc2210bE`) held collateral for cash-secured call oTokens that expired OTM. The Oracle (`0xb5711dAeC960c9487d95bA327c570a7cCE4982c0`) enforces `msg.sender == assetPricer[asset]` on `setExpiryPrice`. The per-asset **pricers were upgradeable proxies** whose owner was a registry at `0x9d7b3586…` exposing **`transferOwnership(address proxy, address newOwner)`** — so the attacker could temporarily take ownership of live pricers used for settlement, swap in a malicious implementation, have it call `Oracle.setExpiryPrice(asset, expiry, inflatedPrice)`, then restore impl + ownership (price manipulation / broken access-checked logic / incorrect calculation / upgradeable dependency). **No validation** checks that expiry prices match the live oracle scale (1e8 USD) or stay within a band of spot: stETH stored ~3.246e18 vs live ~3.246e11 (×1e7), AAVE ~2.044e17 vs ~2.044e10, LINK ~1.406e16 vs ~1.406e9.

Attack (Ethereum, setup block **23,995,254**, redeem block **23,995,263**, **2025-12-14**, txs `0xb73e4594…` setup + `0x16eded25…` redeem; attacker EOA `0x657CDEfc7ef8b459b519dEFc8BED2A67d3cC1aAb`, contract `0x4BFD5C65082171DF83fD0fBBe54aa74909529b2c`):
1. **Setup**: for the stETH/AAVE/LINK/PAXG pricers — take ownership via registry → `setImplementation(malicious)` → `setExpiryPrice` inflated → restore impl + ownership;
2. **Redeem**: burn partial oToken amounts (pool-limited), receive nearly full collateral notional for the 12DEC25 series (expiry 1765526400);
3. swap collateral to WETH and exit;
4. PoC gains **299.48 WETH + 343.88 wstETH + 178,073.78 USDC + 2.55 WBTC** — **~$2.7M**.

**Loss: ~$2.7M.** Bug class: **pricer ownership/upgrade path → wrong-scale `setExpiryPrice` → OTM call redeem as ITM**.

| Field | Value |
|---|---|
| Date | 2025-12-14 (blocks **23,995,254 / 23,995,263**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contracts | MarginPool `0x3c212A04…10bE`; Oracle `0xb5711dAe…82c0`; pricer proxies (stETH `0xa4aC089B…`) + ownership registry `0x9d7b3586…` |
| Attacker | EOA `0x657CDEfc…1aAb` / contract `0x4BFD5C65…9b2c` |
| Attack txs | setup `0xb73e4594…` / redeem `0x16eded25…` |
| Loss | **~$2.7M (299.48 WETH + 343.88 wstETH + 178,073.78 USDC + 2.55 WBTC)** |
| Bug class | Pricer takeover + wrong-scale expiry price |

## Sources (analysis articles)

1. **Registry write-up** — `2025-12-RibbonMarginPool_exp/RibbonMarginPool_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "RibbonMarginPool_exp" (rewrite)

Registry `transferOwnership` → upgrade pricers → malicious impl writes expired price ×1e7 → redeem OTM oTokens for full notional → ~$2.7M.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-12-RibbonMarginPool_exp` forks Ethereum at block **23,995,263** (setup block 23,995,254):

- PoC: **WETH 299.48 · wstETH 343.88 · USDC 178,073.78 · WBTC 2.55** (txs `0xb73e4594…` / `0x16eded25…`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/access-control/broken-logic · vuln/logic/incorrect-calculation · vuln/dependency/upgradeable-contract`.
