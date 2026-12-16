# 2026-10 — KolanHook: KolanHook — expired buy windows settle on the pool's own spot, then the escrowed ETH is bought back with no price limit

**Incident summary:** KolanHook escrows ETH for timed "buy windows" on a single ETH/KLN Uniswap v4 pool (fee 0, tick spacing 10, currency0 native ETH, currency1 KLN 0x2CADc4F2660Bb77a118b0e74fC9E48E935b3a1bF). accept(id) settles a window. After w.expiry, the caller does not have to be w.owner. Settlement reads the live sqrt price. accept passes keep = true. If the manipulated price is above the window's lower tick, the escrowed ETH is placed as single-sided liquidity starting at that price (_addEthAbove), and _buyBack swaps ETH for KLN with sqrtPriceLimitX96 = TickMath.MIN_SQRT_PRICE + 1. The attacker flash-borrows 6.7 WETH from Balancer (fee 0), unwraps, and swaps it to KLN. The hook's before-swap tax takes 0.067 ETH. The pool moves by 6.633 ETH and pays 133,113.398476051441599733 KLN. Tick goes to 92288 output.txt:71. accept(10) and accept(42) then run at that spot. The reverse swap sells the same KLN back and takes 7.979914429958618589 ETH output.txt:325. Repaying 6.7 WETH leaves 1.280491451506671761 ETH, forwarded to the attacker EOA output.txt:342. Both windows were already expired at the fork. Windo

**Loss: Attacker ETH after the flash loan is repaid: 1.280491451506671761 output.txt:7, output.txt:342. Before-balance was dealt to 0 output.txt:6, output.txt:30. On-chain the EOA net was 1.279453 ETH after gas. The test band is.** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/slippage · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chain id 1) / fork parent 26,197,503 / 15 October 2026. The test's fork timestamp 1792062359 is 11:05:59 UTC |
| Chain / block | Ethereum mainnet (chain id 1) / fork parent 26,197,503 / 15 October 2026. The test's fork timestamp 1792062359 is 11:05:59 UTC |
| Vulnerable contract | KolanHook 0x0136feCf49E0217BFd2D9551E8e7b05f174Ba8eC, the hook on the ETH/KLN Uniswap v4 pool |
| Attacker | 0x8df735014EaB81905E76B87Ef0c069BD8e0Ae382 |
| Attacker contract | On-chain helper 0x4d6a41f2B80FE75FacF27F9D0b3DC8bd0EBC835f. PoC deploys a fresh KolanHookExploit. Trace address 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f |
| Attack tx | 0x7b131926e6f06491ae1aead3e419b208c8aa70ed7898e8c5a33d9f52e40915a9, block 26,197,504 |
| Loss | Attacker ETH after the flash loan is repaid: 1.280491451506671761 output.txt:7, output.txt:342. Before-balance was dealt to 0 output.txt:6, output.txt:30. On-chain the EOA net was 1.279453 ETH after gas. The test band is 0.0015 ETH. The reverse swap's take is 7.979914429958618589 ETH against 6.7 ETH borrowed output.txt:325 |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/slippage · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-KolanHook_exp/KolanHook_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-KolanHook_exp" (rewrite)

KolanHook escrows ETH for timed "buy windows" on a single ETH/KLN Uniswap v4 pool (fee 0, tick spacing 10, currency0 native ETH, currency1 KLN 0x2CADc4F2660Bb77a118b0e74fC9E48E935b3a1bF). accept(id) settles a window. After w.expiry, the caller does not have to be w.owner. Settlement reads the live sqrt price. accept passes keep = true. If the manipulated price is above the window's lower tick, the escrowed ETH is placed as single-sided liquidity starting at that price (_addEthAbove), and _buyBack swaps ETH for KLN with sqrtPriceLimitX96 = TickMath.MIN_SQRT_PRICE + 1. The attacker flash-borrows 6.7 WETH from Balancer (fee 0), unwraps, and swaps it to KLN. The hook's before-swap tax takes 0.067 ETH. The pool moves by 6.633 ETH and pays 133,113.398476051441599733 KLN. Tick goes to 92288 output.txt:71. accept(10) and accept(42) then run at that spot. The reverse swap sells the same KLN back and takes 7.979914429958618589 ETH output.txt:325. Repaying 6.7 WETH leaves 1.280491451506671761 ETH, forwarded to the attacker EOA output.txt:342. Both windows were already expired at the fork. Windo

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-KolanHook_exp`: loss Attacker ETH after the flash loan is repaid: 1.280491451506671761 output.txt:7, output.txt:342. Before-balance was dealt to 0 output.txt:6, output.txt:30. On-chain the EOA net was 1.279453 ETH after gas. The test band is 0.0015 ETH. The reverse swap's take is 7.979914429958618589 ETH against 6.7 ETH borrowed output.txt:325; date Ethereum mainnet (chain id 1) / fork parent 26,197,503 / 15 October 2026. The test's fork timestamp 1792062359 is 11:05:59 UTC.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/slippage · vuln/logic/missing-check`.
