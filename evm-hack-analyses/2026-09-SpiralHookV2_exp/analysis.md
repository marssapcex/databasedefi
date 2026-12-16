# 2026-09 — SpiralHookV2: SpiralHookV2 — Uniswap V4 spot getSlot0 prices borrow collateral, and noSameBlockSwap keys the guard on tx.origin

**Incident summary:** 1. Spiral's canonical hook is a Uniswap V4 hook and a SPIRAL/ETH lender. borrow(collateralSpiral, minEthOut) pulls SPIRAL and sizes the ETH debt off LDF.spiralValueInETH(sqrtPriceX96, amount) read from getSlot0 in the same transaction. 2. The intended same-block defence, noSameBlockSwap, reverts only when lastSwapBlockOf[tx.origin] is already this block. afterSwap writes that slot for the swapping origin only. msg.sender of borrow can stay the same attack contract. 3. One origin spends 54 ETH to buy 141,059.241329869479115783 SPIRAL and move the spot. That origin is then burned: its own borrow reverts SwapInSameBlock() (0x003adfed) at output.txt:448. 4. Six other EOAs, each with lastSwapBlockOf == 0, call the same contract's executeBorrow in the same block and extract 64.707280986613435410 ETH. Net of the 54 ETH pump: 10.707280986613435410 ETH (output.txt:957). [PASS] testExploit() gas 1,636,736. Verified borrow (contracts_canonical_v2_SpiralHookV2.sol): spiralValueInETH is instantaneous spot, not a TWAP (contracts_LDF.sol): There is no max deviation from the pre-swap sqrt price, no

**Loss: 10.707280986613435410 ETH net. 54 ETH buys 141,059.241329869479115783 SPIRAL; six same-block borrows pull 64.707280986613435410 ETH back out. SlowMist printed the loss as ~10.7 ETH (~$26.8k)..** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/access-control/tx-origin · vuln/access-control/guard-bypass**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / live attack block 25,974,146 (7 txs) / fork parent 25,974,145 / 2026-09-14 |
| Chain / block | Ethereum (chainId 1) / live attack block 25,974,146 (7 txs) / fork parent 25,974,145 / 2026-09-14 |
| Vulnerable contract | SpiralHookV2 0x1725577d…aacc — the V4 hook and the lending book (sources/SpiralHookV2_172557) |
| Victim / pool | Uniswap V4 0x000000000004444c5dc75cB358380D2e3dE08A90 |
| Attacker | 0x859E69A2…a2F0 |
| Attacker contract | 0x0C23C8BC…6F86. This PoC deploys a reconstruction at 0x5615dEB7…b72f (output.txt:371). |
| Loss | 10.707280986613435410 ETH net. 54 ETH buys 141,059.241329869479115783 SPIRAL; six same-block borrows pull 64.707280986613435410 ETH back out. SlowMist printed the loss as ~10.7 ETH (~$26.8k). |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/access-control/tx-origin · vuln/access-control/guard-bypass |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-SpiralHookV2_exp/SpiralHookV2_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-SpiralHookV2_exp" (rewrite)

1. Spiral's canonical hook is a Uniswap V4 hook and a SPIRAL/ETH lender. borrow(collateralSpiral, minEthOut) pulls SPIRAL and sizes the ETH debt off LDF.spiralValueInETH(sqrtPriceX96, amount) read from getSlot0 in the same transaction. 2. The intended same-block defence, noSameBlockSwap, reverts only when lastSwapBlockOf[tx.origin] is already this block. afterSwap writes that slot for the swapping origin only. msg.sender of borrow can stay the same attack contract. 3. One origin spends 54 ETH to buy 141,059.241329869479115783 SPIRAL and move the spot. That origin is then burned: its own borrow reverts SwapInSameBlock() (0x003adfed) at output.txt:448. 4. Six other EOAs, each with lastSwapBlockOf == 0, call the same contract's executeBorrow in the same block and extract 64.707280986613435410 ETH. Net of the 54 ETH pump: 10.707280986613435410 ETH (output.txt:957). [PASS] testExploit() gas 1,636,736. Verified borrow (contracts_canonical_v2_SpiralHookV2.sol): spiralValueInETH is instantaneous spot, not a TWAP (contracts_LDF.sol): There is no max deviation from the pre-swap sqrt price, no

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-SpiralHookV2_exp`: loss 10.707280986613435410 ETH net. 54 ETH buys 141,059.241329869479115783 SPIRAL; six same-block borrows pull 64.707280986613435410 ETH back out. SlowMist printed the loss as ~10.7 ETH (~$26.8k).; date Ethereum (chainId 1) / live attack block 25,974,146 (7 txs) / fork parent 25,974,145 / 2026-09-14.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/access-control/tx-origin · vuln/access-control/guard-bypass`.
