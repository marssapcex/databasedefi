# 2026-05 — TesseraSwap: TesseraSwap Exploit — CEI Violation: Treasury Pays the Output Token Before Collecting the Input Token

**Incident summary:** 1. TesseraSwap.tesseraSwapWithCallback (src_TesseraSwap.sol:46-65) is a router-style swap: a caller specifies (tokenIn, tokenOut, amountSpecified, …), an off-chain "Tessera engine" quotes (amountIn, amountOut), and the contract trades the caller's tokenIn for tokenOut paid out of a treasury wallet (tesseraTreasury). 2. The function performs the legs out of order. It first sends amountOut of tokenOut from the treasury to the recipient (src_TesseraSwap.sol:59), then invokes the caller's tesseraSwapCallback (:60), and only afterwards checks that the contract's tokenIn balance grew by amountIn (:61). 3. Because the recipient receives the output token *before* it must hand over the input token, the callback becomes a free, intra-call flash of the treasury's output token. The attacker uses the just-received USDC to buy exactly the WETH the contract demands, on an external venue, at the true market rate. 4. The Tessera engine quoted 513,291,572 USDC out for 0.240439713116596060 WETH in on the first loop (output.txt:102 / output.txt:99). The attacker bought that exact 0.2404 WETH from the Pa

**Loss: 13,065,334 USDC (6-decimals raw) ≈ $13.07 of USDC siphoned from the Tessera treasury *per attack transaction*, repeated across the campaign for the headline ~$20K. Profit asserted by the PoC for this single replayed tx: .** Bug class: **vuln/logic/incorrect-order-of-operations · vuln/reentrancy/cross-contract · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | Base (chainId 8453) / fork block 46,175,320 / May 2026 |
| Chain / block | Base (chainId 8453) / fork block 46,175,320 / May 2026 |
| Vulnerable contract | TesseraSwap — 0x55555522005BcAE1c2424D474BfD5ed477749E3e (Base) |
| Victim / pool | Tessera treasury wallet — 0x3dBE077e7986657E95e1CC50089f17a5a4AF0AaE (the tesseraTreasury that funds every swap's output leg) |
| Attacker | 0x2352a1FcA90182509dCa9c12B2CAd582a38E8b82 |
| Attacker contract | 0x74513519689b1fb427747624a4dd87b3849d39cd (the on-chain deployment; the PoC re-deploys equivalent logic as TesseraSwapAttacker) |
| Attack tx | 0xc2df72ff612c90e07c9e051e7772a39f31fb4ca9e61f5b705f921bffa26b36de |
| Loss | 13,065,334 USDC (6-decimals raw) ≈ $13.07 of USDC siphoned from the Tessera treasury *per attack transaction*, repeated across the campaign for the headline ~$20K. Profit asserted by the PoC for this single replayed tx: 13065334 USDC. |
| Bug class | vuln/logic/incorrect-order-of-operations · vuln/reentrancy/cross-contract · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-TesseraSwap_exp/TesseraSwap_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-TesseraSwap_exp" (rewrite)

1. TesseraSwap.tesseraSwapWithCallback (src_TesseraSwap.sol:46-65) is a router-style swap: a caller specifies (tokenIn, tokenOut, amountSpecified, …), an off-chain "Tessera engine" quotes (amountIn, amountOut), and the contract trades the caller's tokenIn for tokenOut paid out of a treasury wallet (tesseraTreasury). 2. The function performs the legs out of order. It first sends amountOut of tokenOut from the treasury to the recipient (src_TesseraSwap.sol:59), then invokes the caller's tesseraSwapCallback (:60), and only afterwards checks that the contract's tokenIn balance grew by amountIn (:61). 3. Because the recipient receives the output token *before* it must hand over the input token, the callback becomes a free, intra-call flash of the treasury's output token. The attacker uses the just-received USDC to buy exactly the WETH the contract demands, on an external venue, at the true market rate. 4. The Tessera engine quoted 513,291,572 USDC out for 0.240439713116596060 WETH in on the first loop (output.txt:102 / output.txt:99). The attacker bought that exact 0.2404 WETH from the Pa

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-TesseraSwap_exp`: loss 13,065,334 USDC (6-decimals raw) ≈ $13.07 of USDC siphoned from the Tessera treasury *per attack transaction*, repeated across the campaign for the headline ~$20K. Profit asserted by the PoC for this single replayed tx: 13065334 USDC.; date Base (chainId 8453) / fork block 46,175,320 / May 2026.
- Registry classes: `vuln/logic/incorrect-order-of-operations · vuln/reentrancy/cross-contract · vuln/oracle/price-manipulation`.
