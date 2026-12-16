# 2025-06 — Gradient Market Maker Pool (ETH): `lpSharesToMint = (tokenAmount + msg.value) * totalLPShares / totalLiquidity` **sums raw ERC-20 base units 1:1 with ETH wei** — deposit 950 GRAY (≈0.63 ETH) + 0.632 ETH to mint 99.68% of the pool's LP shares, then withdraw the pool's 3.643 ETH: +3.0109 ETH

**Incident summary:** `GradientMarketMakerPool` (`0x37Ea5f691bCe8459C66fFceeb9cf34ffa32fdadC`, Ethereum, Solidity v0.8.26, optimizer 1 run; per-token pool, registry `0x893D41635725d8EA6F528D3f3F3DF3E9e8076934`) lets market makers provide **ETH + a token** and mint LP shares (`provideLiquidity`, :107-184; withdraw :189-270). **The pool computes LP shares, total liquidity and per-user balances by adding the raw token amount to raw `msg.value` (wei) as if 1 token unit == 1 wei**: `lpSharesToMint = (tokenAmount + msg.value) * pool.totalLPShares / pool.totalLiquidity`. The GRAY token (`0xa776A95223C500E81Cb0937B291140fF550ac3E4`) traded at **950 GRAY ≈ 0.632 ETH** on Uniswap, but to the pool 950 GRAY (`950e18` base units) registers as **950.63 "units"** while the entire honest pool held only **3.02 ETH ≈ 3.02 "units"** — mixed-unit LP share accounting (decimal mismatch / price calculation).

Attack (Ethereum mainnet, fork at block **22,765,113**, **June 2025**, tx `0xb5cfa3f86ce9506e2364475dc43c44de444b079d4752edbffcdad7d1654b1f67`; attacker EOA `0x1234567a98230550894bf93e2346a8bc5c3b36e3`, contract `0xcb4059bb021f4cf9d90267b7961125210cedb792`; Morpho Blue flash 3 WETH):
1. flash-borrows **3 WETH** from Morpho Blue; buys **1000 GRAY** on Uniswap for ≈0.665 WETH (uses 950);
2. calls `provideLiquidity{value: 0.632 ETH}(GRAY, 950e18, 0)` → mints **707,569 LP shares = 99.68% of the pool** (:155-162);
3. `withdrawLiquidity(GRAY, 10000)` (100%) → receives **99.68% of `pool.totalEth` = 3.643 ETH** plus 946.99 GRAY (:213-216);
4. re-wraps, repays 3 WETH; **+3.010899 ETH** siphoned from the pool; realized attacker profit **+2.346098 WETH** (~$5,000).

**Loss: ~$5,000 (3.0109 ETH; PoC nets 2.346 WETH).** Bug class: **broken share accounting — ETH (wei) summed 1:1 with ERC-20 token base units**.

| Field | Value |
|---|---|
| Date | June 2025 (fork block **22,765,113**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `GradientMarketMakerPool` `0x37Ea5f691bCe8459C66fFceeb9cf34ffa32fdadC` (v0.8.26) |
| Token | GRAY `0xa776A95223C500E81Cb0937B291140fF550ac3E4` |
| Registry | `GradientRegistry` `0x893D41635725d8EA6F528D3f3F3DF3E9e8076934` |
| Attacker | EOA `0x1234567a…36e3` / contract `0xcb4059bb…b792` |
| Attack tx | `0xb5cfa3f86ce9506e2364475dc43c44de444b079d4752edbffcdad7d1654b1f67` |
| Loss | **+3.010899 ETH (+2.346098 WETH realized, ~$5K)** |
| Bug class | Mixed-unit LP share accounting |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-GradientMakerPool_exp/GradientMakerPool_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "GradientMakerPool_exp" (rewrite)

Flash 3 WETH → buy 1000 GRAY → `provideLiquidity(950 GRAY + 0.632 ETH)` → 99.68% shares → withdraw 3.643 ETH → +3.0109 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-GradientMakerPool_exp` forks Ethereum at block **22,765,113**:

- PoC: 707,569 LP shares (99.68%); **+3.010899 ETH siphoned / +2.346098 WETH realized** (tx `0xb5cfa3f8…1f67`).
- Registry notes: classes `vuln/arithmetic/decimal-mismatch · vuln/logic/price-calculation`.
