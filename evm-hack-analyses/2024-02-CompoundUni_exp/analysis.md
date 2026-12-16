# 2024-02 — Compound v2 cUNI: the Open Oracle (`UniswapAnchoredView`) reporter had **stopped updating UNI** — the stored price froze at **$8.34** while UNI traded ~$9.8-10, and there is no freshness check, so borrowing UNI to the oracle's limit and dumping it at market leaves bad debt: +1,273.31 USDC this leg, ~$439,537 bad debt

**Incident summary:** Compound v2 prices cTokens via the **Open Oracle** `UniswapAnchoredView` (`0x50ce56A3239671Ab62f185704Caedf626352741e`, Solidity v0.8.7, opt 1): per-symbol `prices[symbolHash].price` is pushed by an off-chain reporter and bounded against a Uniswap V3 TWAP anchor (`validate` / `isWithinAnchor`, lines 151-176 and 233-249). By the time of the attack the **reporter had effectively stopped updating UNI**: the stored price was frozen at **$8.34 / UNI** while UNI traded materially higher (~$9.8+ on Uniswap — a ~15-18% gap). The Comptroller trusts the stored price for both collateral and borrow limits, and there is no freshness/staleness check on the feed.

Attack (Ethereum mainnet, fork `19,290,920` (19,290,921 − 1), **Feb 29, 2024**, tx `0xaee0f8d1235584a3212f233b655f87b89f22f1d4890782447c4ef742b37af58d`; attacker EOA `0xe000008459b74a91e306a47c808061dfa372000e`, contract `0x2f99fb66ea797e7fa2d07262402ab38bd5e53b12`; cUNI `0x35A18000230DA775CAc24873d00Ff85BccdeD550`):
1. flash-loans USDC, supplies it as **collateral** (mint cUSDC, `enterMarkets`);
2. borrows the **maximum UNI** the underpriced oracle allows — `liquidity / $8.34` — more UNI than the collateral's real market value justifies;
3. dumps the UNI on Uniswap V3 at its **true** market price and repays the flash loan;
4. net **+1,273.306899 USDC** retained this leg; ~**$439,537** in bad debt created across the cUNI market. No reentrancy or oracle manipulation — a **stale, un-refreshed price feed** with no staleness check.

**Loss: ~$439,537 bad debt.** Bug class: **stale/un-maintained oracle price — off-chain reporter stopped posting, so `prices[UNI_HASH]` lagged the market and the `isWithinAnchor` TWAP guard does not check freshness**.

| Field | Value |
|---|---|
| Date | Feb 29, 2024 (fork **19,290,920**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Open Oracle `UniswapAnchoredView` `0x50ce56A3239671Ab62f185704Caedf626352741e` (v0.8.7) |
| Victim market | Compound v2 cUNI `0x35A18000230DA775CAc24873d00Ff85BccdeD550` |
| Attacker | EOA `0xe0000084…000e` / contract `0x2f99fb66…3b12` |
| Attack tx | `0xaee0f8d1235584a3212f233b655f87b89f22f1d4890782447c4ef742b37af58d` |
| Loss | **~$439,537 bad debt; +1,273.31 USDC here** |
| Bug class | Stale UNI oracle price ($8.34 vs ~$9.8) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CompoundUni_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CompoundUni_exp" (rewrite)

Stale $8.34 UNI price → borrow max UNI against USDC → dump at ~$9.8 → **+1,273.31 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-CompoundUni_exp` forks Ethereum at block **19,290,920**:

- PoC: net USDC retained **+1,273.306899**; bad debt ~$439,537 (tx `0xaee0f8d1…f58d`).
- Registry notes: classes `vuln/oracle/stale-price`.
