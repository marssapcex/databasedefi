# 2026-02 — XDKRecycle: XDK Exploit — Sell-Path "Recycle" Removes XDK from the Live Pair and sync()s

**Incident summary:** 1. XDK is a fee-on-transfer "deflationary + dividend" token on BSC. Its uniswapV2Pair is the live XDK/GPC PancakeSwap pair (GPC, ticker for the AMMToken contract, is the quote asset). Every buy/sell routed through that pair runs through XDK._transfer → handlerTranscation (contracts_XDK.sol:202-281). 2. On a sell, the contract calls _recycleFromBlackHoleOnSell(transferAmount) (contracts_XDK.sol:400-467). That routine is meant to "recycle" XDK from the dead-wallet's LP share, but it is implemented as two raw super._transfer(uniswapV2Pair, …) calls — _transfer(pair → DEAD_WALLET, actualRecycleXdk) and _transfer(pair → address(this), otherLpTotalShrink) — followed by lpContract.sync(). This is an un-compensated one-sided removal of XDK from the pair's reserve: ~10% of the pool's XDK is deleted/moved out, no GPC moves, and sync() forces the pair to accept the smaller XDK reserve. 3. The attacker flash-borrows 99,789,278,778,620,420,792,392,638 GPC (~9.98e25, ≈99% of the WBNB/GPC pair's GPC reserve) via a pancakeCall flash swap from the WBNB/GPC pair (output.txt:1614), then buys XDK out of

**Loss: ~6.84 WBNB — 6.840316534082275362 WBNB (~$3–4K) forwarded to the attacker EOA, sourced from the manipulated XDK/GPC liquidity.** Bug class: **vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price**.

| Field | Value |
|---|---|
| Date | BSC / fork pinned at 81,556,795 / Feb 2026 |
| Chain / block | BSC / fork pinned at 81,556,795 / Feb 2026 |
| Vulnerable contract | XDK token — 0x02739BE625f7A1Cb196F42dceEe630C394DD9FAA |
| Victim / pool | XDK/GPC PancakeV2 pair — 0xe3cBa5C0A8efAeDce84751aF2EFDdCf071D311a9 (XDK's configured uniswapV2Pair) |
| Attacker | 0xB180eF1bF6FB3e9A0b5dB4460e4DB804e946cC8a |
| Attacker contract | 0x1e7e4e41defde022e78add6f6e406a7520b63c70 (PoC redeploys the same logic at 0xcf3C8c908D19E45b4abF8A8323fbA45a992d6F8b) |
| Attack tx | 0x4848bae0fe22f781a94b4613596e7640f70d443db03b6a18fdaffcd30de718d0 |
| Loss | ~6.84 WBNB — 6.840316534082275362 WBNB (~$3–4K) forwarded to the attacker EOA, sourced from the manipulated XDK/GPC liquidity |
| Bug class | vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price |

## Sources (analysis articles)

1. **Registry write-up** — `2026-02-XDKRecycle_exp/XDKRecycle_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-02-XDKRecycle_exp" (rewrite)

1. XDK is a fee-on-transfer "deflationary + dividend" token on BSC. Its uniswapV2Pair is the live XDK/GPC PancakeSwap pair (GPC, ticker for the AMMToken contract, is the quote asset). Every buy/sell routed through that pair runs through XDK._transfer → handlerTranscation (contracts_XDK.sol:202-281). 2. On a sell, the contract calls _recycleFromBlackHoleOnSell(transferAmount) (contracts_XDK.sol:400-467). That routine is meant to "recycle" XDK from the dead-wallet's LP share, but it is implemented as two raw super._transfer(uniswapV2Pair, …) calls — _transfer(pair → DEAD_WALLET, actualRecycleXdk) and _transfer(pair → address(this), otherLpTotalShrink) — followed by lpContract.sync(). This is an un-compensated one-sided removal of XDK from the pair's reserve: ~10% of the pool's XDK is deleted/moved out, no GPC moves, and sync() forces the pair to accept the smaller XDK reserve. 3. The attacker flash-borrows 99,789,278,778,620,420,792,392,638 GPC (~9.98e25, ≈99% of the WBNB/GPC pair's GPC reserve) via a pancakeCall flash swap from the WBNB/GPC pair (output.txt:1614), then buys XDK out of

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-02-XDKRecycle_exp`: loss ~6.84 WBNB — 6.840316534082275362 WBNB (~$3–4K) forwarded to the attacker EOA, sourced from the manipulated XDK/GPC liquidity; date BSC / fork pinned at 81,556,795 / Feb 2026.
- Registry classes: `vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price`.
