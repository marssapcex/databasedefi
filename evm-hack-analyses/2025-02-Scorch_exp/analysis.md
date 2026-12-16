# 2025-02 — Scorch OTC (ETH): `scorch(amount)` burns tokens for ETH priced by a **live Uniswap V2 `getAmountsOut()` spot quote** from a pool the caller can reprice in the same tx — flash 4 WETH to buy OTC and collapse its price, then burn at the manipulated quote: 0.337 ETH

**Incident summary:** **Scorch** (OTC, `0xA3D0e72c8A2fE9127A77412BF34bEe5e4945bd49`, Ethereum, Solidity 0.8.19) is a deflationary ERC-20 with a Uniswap V2 pair (`0xbB67277F05f9954263422C8d45494035e11cDD01`) that accumulates ETH in the contract (buy/sell tax). **`scorch(amount)`** lets any holder burn OTC tokens and receive ETH directly from the contract balance — but the ETH payout is priced with `uniswapV2Router.getAmountsOut(...)`, a **live spot quote taken from a pool the caller can arbitrarily reprice within the same transaction** (price-manipulation / spot-price / price-calculation / flash-loan-attack). There's a per-call cap: if the contract balance is >1 ETH, the cap is `balance / burnCapDivisor` with `burnCapDivisor = 10` (≤10% per call); because the cap is a percentage of the contract balance and extractable on every iteration, the treasury is fully drainable.

Attack (Ethereum mainnet, fork block **21,822,423**, **2025-02-10** (block ts 1739266559), tx `0x02dc4409af99de400b2427dad525c31467a8fd2ac6cb251f885d33c073510ba2`; attacker EOA `0xc9A5643eD8E4CD68d16FE779D378C0E8e7225A54`, contract `0x60E1a5714AB98f4ba55811c45899Fb425433BB65`):
1. flash-borrows **4 WETH** from a Uniswap V3 pool;
2. swaps WETH into the OTC/WETH pair to buy OTC — collapsing the OTC spot price;
3. calls `scorch(amount)` in a loop: the manipulated `getAmountsOut` quote pays a larger ETH amount than the token's true value, up to 10% of treasury per call;
4. net **≈ +0.33708 ETH** (from 0.00000 → 0.33708; reported ~0.14 ETH on-chain, 0.337 ETH reproduced in the fork trace).

**Loss: ~0.14–0.337 ETH.** Bug class: **a burn-for-ETH function prices the ETH payout with a live Uniswap V2 `getAmountsOut()` spot quote from a caller-repriced pool**.

| Field | Value |
|---|---|
| Date | 2025-02-10 (fork block **21,822,423**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Scorch `0xA3D0e72c8A2fE9127A77412BF34bEe5e4945bd49` (0.8.19) |
| Pair | OTC/WETH `0xbB67277F05f9954263422C8d45494035e11cDD01` |
| Attacker | EOA `0xc9A5643e…5A54` / contract `0x60E1a571…BB65` |
| Attack tx | `0x02dc4409af99de400b2427dad525c31467a8fd2ac6cb251f885d33c073510ba2` |
| Loss | **0.33708 ETH (PoC; ~0.14 ETH on-chain)** |
| Bug class | Spot quote in `scorch()` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-Scorch_exp/Scorch_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Scorch_exp" (rewrite)

Flash 4 WETH → buy OTC, collapse spot → loop `scorch()` at manipulated `getAmountsOut` → 0.337 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-Scorch_exp` reproduces the 2025-02-10 incident:

- PoC: **≈+0.33708 ETH** (tx `0x02dc4409…0ba2`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/logic/price-calculation · vuln/defi/flash-loan-attack`.
