# 2025-01 — AIXBT forced-swap (Base): a victim contract exposes selector `0x229e9756` gated only by `key == keccak256("1205060227")` — a **public bytecode constant** — that approves its **whole token balance** to a router and swaps with caller-supplied `tokenOut`/`fee` and **no `amountOutMinimum`**: point it at two fresh attacker-only V3 pools, take the victim's USDC and WETH: 13,598.80 USDC

**Incident summary:** A small treasury/tax-swap contract on Base, `0x32cD8541cCD275A70dDA33A9fD490D948A78E1ff` (bytecode only, not verified), holds protocol funds (**6,002.76 USDC** and **2.3029 WETH**) and exposes a public function with selector **`0x229e9756`** that, when called with the right `key`, approves its **entire token balance** to the Uniswap-V3 router and swaps it. Access is gated by `key == keccak256("1205060227") || msg.sender == runner || msg.sender == owner` (test/AIXBTForcedSwap_exp.sol:103-108) — and the `key` is a **compile-time constant baked into the bytecode**, so anyone reading the deployed code can lift it. Worse, the selector takes `tokenIn`, `amountIn`, `tokenOut`, `fee` and an implicit recipient from the caller, with **no whitelist on the output pool and no `amountOutMinimum`/price floor** — the auth-key selector's broken access control.

Attack (Base, block **25,559,856**, **Jan 2025**, tx `0x5a7462b79d6df0048299c229bdca232ea6dcb97d80cd3b512c28e67db2370d47`; attacker EOA `0x312B559b41139c75a75c7aE1ea4454e661a02647`, contract `0x4f3a1aebc074ef7a1b3675d7b8d4c5a72d629fac`, PoC re-deploys `AIXBTForcedSwapExploit`; token AIXBT `0x4F9Fd6Be4a90f2620860d680c0d4d5Fb53d1A825`):
1. lifts the `key` constant from bytecode and calls `0x229e9756`;
2. **creates two brand-new attacker-only Uniswap-V3 pools** (AIXBT/USDC and WETH/AIXBT, both 0.01% fee, initialised at a 1:1 `sqrtPriceX96 = 2^96`), seeding each with one-sided liquidity;
3. because the attacker is the **only** LP and the swap has `amountOutMinimum = 0`, the victim receives AIXBT at the attacker's chosen (terrible) price; the victim's USDC and WETH land in the attacker's pools;
4. `decreaseLiquidity` + `collect` both positions, reclaiming the borrowed AIXBT plus the victim's USDC and WETH; tops up the missing AIXBT (the tax portion) on the deep AIXBT/USDC 1% pool for **1.427628 USDC**;
5. net **+13,598.795675 USDC** — 6,002.76 USDC and 2.3029 WETH straight from the victim's treasury, the WETH leg ≈7,596 USD.

**Loss: 13,598.80 USDC.** Bug class: **broken access control on a "swap whole balance" selector — auth `key` is a public bytecode constant, plus unvalidated output pool / zero slippage**.

| Field | Value |
|---|---|
| Date | Jan 2025 (block **25,559,856**) |
| Chain / block | Base |
| Vulnerable contract | Victim `0x32cD8541cCD275A70dDA33A9fD490D948A78E1ff` (bytecode-only) |
| Victim funds | 6,002.76 USDC + 2.3029 WETH |
| Token | AIXBT `0x4F9Fd6Be4a90f2620860d680c0d4d5Fb53d1A825` |
| Attacker | EOA `0x312B559b…2647` / contract `0x4f3a1aeb…9fac` |
| Attack tx | `0x5a7462b79d6df0048299c229bdca232ea6dcb97d80cd3b512c28e67db2370d47` |
| Loss | **13,598.795675 USDC** |
| Bug class | Public auth key + forced swap into fake pools |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AIXBTForcedSwap_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AIXBTForcedSwap_exp" (rewrite)

Read constant `key` → call selector → victim swaps whole balance at amountOutMin 0 into attacker-created V3 pools → collect.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-AIXBTForcedSwap_exp` forks Base at block **25,559,856**:

- PoC: victim 6,002.76 USDC + 2.3029 WETH; **+13,598,795,675 raw USDC (13,598.795675)** (tx `0x5a7462b7…0d47`).
- Registry notes: classes `vuln/access-control/secret-exposure · vuln/access-control/missing-auth`.
