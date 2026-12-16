# 2026-04 — KipseliPropAMM: Kipseli PropAMM Exploit — USD-Scale Quote Misread as cbBTC Token Units

**Incident summary:** 1. PropAMMWrapper.swap(tokenIn, amountIn, tokenOut, minOutAmount, recipient) (src_PropAMMWrapper.sol#L34-L41) is a thin front-end to an external "PropAMM" pricing engine. It pulls amountIn of tokenIn from the caller, forwards the swap to the PropAMM, and then safeTransfers the PropAMM's returned amountOut of tokenOut to the recipient. 2. For the route WETH → cbBTC with amountIn = 0.04 WETH, the PropAMM pricing engine returns amountOut = 92,654,870 from quote(...) (output.txt:2451) and 92,610,395 from swap(...) (output.txt:2599). These integers are the USD value of the input scaled to 8 decimals — 0.04 WETH ≈ $92.65 at the fork-block WETH price of 231,669,420,000 (8-decimal Chainlink answer ≈ $2,316.69, output.txt:2555). 3. cbBTC also has 8 decimals, so the wrapper transfers the raw integer 92,610,395 directly as a cbBTC quantity: IERC20(tokenOut).safeTransfer(recipient, amountOut) (src_PropAMMWrapper.sol#L40). A number that *meant* "$92.65" is reinterpreted as 0.92610395 cbBTC. 4. At the fork-block cbBTC price (~$75,613, derived from the 7,561,397,865,916 8-decimal feed answer at out

**Loss: 0.92610395 cbBTC (raw 92,610,395, 8 decimals) drained from a Kipseli-controlled cbBTC holder wallet — ≈ $70K at the fork-block price (~$75.6K/BTC). Asset: cbBTC (0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf).** Bug class: **vuln/arithmetic/decimal-mismatch · vuln/oracle/spot-price**.

| Field | Value |
|---|---|
| Date | Base (chainId 8453) / fork block 45,008,654 / April 2026 |
| Chain / block | Base (chainId 8453) / fork block 45,008,654 / April 2026 |
| Vulnerable contract | Kipseli PropAMMWrapper — 0xd35C6717cCa1E04696B694DCb1643Ac3620D2152 (Base) |
| Victim / pool | Kipseli cbBTC holder / market-maker wallet — 0xBEE3211ab312a8D065c4FeF0247448e17A8da000 (the wallet() the PropAMM pulls cbBTC out of) |
| Attacker | 0x2352a1FcA90182509dCa9c12B2CAd582a38E8b82 |
| Attacker contract | 0x74513519689b1fb427747624a4dd87b3849d39cd (PoC re-deploys equivalent logic as KipseliAttack) |
| Attack tx | 0x96edeeb3d49d7a54c60d227bedce5bf64df5d52effd9fd80334175a9553db3bb |
| Loss | 0.92610395 cbBTC (raw 92,610,395, 8 decimals) drained from a Kipseli-controlled cbBTC holder wallet — ≈ $70K at the fork-block price (~$75.6K/BTC). Asset: cbBTC (0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf) |
| Bug class | vuln/arithmetic/decimal-mismatch · vuln/oracle/spot-price |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-KipseliPropAMM_exp/KipseliPropAMM_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-KipseliPropAMM_exp" (rewrite)

1. PropAMMWrapper.swap(tokenIn, amountIn, tokenOut, minOutAmount, recipient) (src_PropAMMWrapper.sol#L34-L41) is a thin front-end to an external "PropAMM" pricing engine. It pulls amountIn of tokenIn from the caller, forwards the swap to the PropAMM, and then safeTransfers the PropAMM's returned amountOut of tokenOut to the recipient. 2. For the route WETH → cbBTC with amountIn = 0.04 WETH, the PropAMM pricing engine returns amountOut = 92,654,870 from quote(...) (output.txt:2451) and 92,610,395 from swap(...) (output.txt:2599). These integers are the USD value of the input scaled to 8 decimals — 0.04 WETH ≈ $92.65 at the fork-block WETH price of 231,669,420,000 (8-decimal Chainlink answer ≈ $2,316.69, output.txt:2555). 3. cbBTC also has 8 decimals, so the wrapper transfers the raw integer 92,610,395 directly as a cbBTC quantity: IERC20(tokenOut).safeTransfer(recipient, amountOut) (src_PropAMMWrapper.sol#L40). A number that *meant* "$92.65" is reinterpreted as 0.92610395 cbBTC. 4. At the fork-block cbBTC price (~$75,613, derived from the 7,561,397,865,916 8-decimal feed answer at out

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-KipseliPropAMM_exp`: loss 0.92610395 cbBTC (raw 92,610,395, 8 decimals) drained from a Kipseli-controlled cbBTC holder wallet — ≈ $70K at the fork-block price (~$75.6K/BTC). Asset: cbBTC (0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf); date Base (chainId 8453) / fork block 45,008,654 / April 2026.
- Registry classes: `vuln/arithmetic/decimal-mismatch · vuln/oracle/spot-price`.
