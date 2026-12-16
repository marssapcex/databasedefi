# 2026-10 — EtherVista: EtherVista — swap's constant-product (K) check multiplies two uint112 reserves, so the invariant overflows and the pool drains

**Incident summary:** EtherVista is a Uniswap-V2-style AMM (token0 = WETH, token1 = VISTA). Its swap ends with the stock-looking constant-product check require(balance0 * balance1 >= reserve0 * reserve1, "K"). In Uniswap V2 the reserves are widened to uint256 first (uint(_reserve0) * _reserve1). EtherVista dropped the widening: reserve0 and reserve1 are the pair's uint112 private storage fields, and under solc 0.5.16 (no overflow checks) reserve0 * reserve1 is computed at uint112 width and wraps mod 2^112 (~5.19e33). For this pool the true product is ~2.68e42 output.txt:37 but the value swap actually compares against is the wrapped ~3.76e33 output.txt:38. So the invariant is trivially satisfiable while the pool is being emptied. swap is callable only by factory.router(). The attacker already controlled the factory's routerSetter, so one block earlier (block 26,152,250) they called factory.setRouter(attackerRouter) — no timelock protects it — swapping the legitimate router for their own contract. Then, in the drain tx, the malicious router made two swap calls that the overflowed K-check waved through, taki

**Loss: 7.477952467865157795.** Bug class: **vuln/arithmetic/integer-overflow · vuln/defi/invariant-bypass · vuln/access-control/privileged-role-takeover**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chainId 1) / fork parent 26,152,258 / drain block timestamp 1,791,517,679 = 2026-10-09 03:47:59 UTC |
| Chain / block | Ethereum mainnet (chainId 1) / fork parent 26,152,258 / drain block timestamp 1,791,517,679 = 2026-10-09 03:47:59 UTC |
| Vulnerable contract | EtherVistaPair 0xfdd05552F1377aA488AFed744c8024358AF02041. VERIFIED, solc 0.5.16. Bug in swap(uint256,uint256,address,bytes) at ethervista_pair_source.sol:633 |
| Victim / pool | 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2 |
| Attacker | 0xBBf8f3fe8e4FdF6b594E6107144D78293D2018Fa |
| Attack tx | 0xb2c7332d9e1be6a86d9d37083aa4cc0d94b60eb95cc9b29494555a3c09764930 (block 26,152,259) |
| Loss | 7.477952467865157795 |
| Bug class | vuln/arithmetic/integer-overflow · vuln/defi/invariant-bypass · vuln/access-control/privileged-role-takeover |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-EtherVista_exp/EtherVista_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-EtherVista_exp" (rewrite)

EtherVista is a Uniswap-V2-style AMM (token0 = WETH, token1 = VISTA). Its swap ends with the stock-looking constant-product check require(balance0 * balance1 >= reserve0 * reserve1, "K"). In Uniswap V2 the reserves are widened to uint256 first (uint(_reserve0) * _reserve1). EtherVista dropped the widening: reserve0 and reserve1 are the pair's uint112 private storage fields, and under solc 0.5.16 (no overflow checks) reserve0 * reserve1 is computed at uint112 width and wraps mod 2^112 (~5.19e33). For this pool the true product is ~2.68e42 output.txt:37 but the value swap actually compares against is the wrapped ~3.76e33 output.txt:38. So the invariant is trivially satisfiable while the pool is being emptied. swap is callable only by factory.router(). The attacker already controlled the factory's routerSetter, so one block earlier (block 26,152,250) they called factory.setRouter(attackerRouter) — no timelock protects it — swapping the legitimate router for their own contract. Then, in the drain tx, the malicious router made two swap calls that the overflowed K-check waved through, taki

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-EtherVista_exp`: loss 7.477952467865157795; date Ethereum mainnet (chainId 1) / fork parent 26,152,258 / drain block timestamp 1,791,517,679 = 2026-10-09 03:47:59 UTC.
- Registry classes: `vuln/arithmetic/integer-overflow · vuln/defi/invariant-bypass · vuln/access-control/privileged-role-takeover`.
