# 2024-02 — GAIN (GainOS): `balanceOf` is **path-dependent** — the same gons report different amounts depending on whether an account was sorted onto `SideA`, `SideB`, or neither (divisors differ), and a holder gets a side on its **first non-exempt receive** — send the pair dust GAIN to shrink `balanceOf(pair)` without any GAIN leaving, then `skim()`+`sync()`: k collapses, sell dust: 6.4329 WETH

**Incident summary:** **`GAIN`** (GainOS, `0xdE59b88abEFA5e6C8aA6D742EeE0f887Dab136ac`, Solidity v0.8.7, opt 200) is an Ampleforth-style rebase ("gons") token with a gamification layer: internally accounts hold `_gonBalances[who]` and the public balance divides by a divisor. Every holder is secretly on one of two teams (`SideA`/`SideB`) or side-less, and **`balanceOf` computes with a different divisor per side** (GAIN.sol:758-768): `_sideA`/`_sideB` start at the original `INITIAL_FRAGMENTS_SUPPLY` and only grow by per-side yield, while the default `_gonsPerFragment = TOTAL_GONS / _totalSupply` tracks the much larger rebased supply — at the fork block `_sideA / _totalSupply ≈ 0.654`, so the **same gon balance reports ~35% less when the account is on `SideA`**. The fatal part: a side is assigned **the first time an account receives GAIN while not fee-exempt** (lines 898-908) and **nothing exempts the AMM pair**.

Attack (Ethereum mainnet, forked at **19,277,619**, tx in **19,277,620**, **Feb 2024**, tx `0x7acc896b8d82874c67127ff3359d7437a15fdb4229ed83da00da1f4d8370764e`; attacker EOA `0x0000000f95c09138dfea7d9bcf3478fc2e13dcab`, contract `0x9a4b9fd32054bfe2099f2a0db24932a4d5f38d0f`; Uni V3 USDT/WETH pool `0xc7bBeC68…67D4` flash; GAIN/WETH pair `0x31d80EA33271891986D873B397d849A92EF49255`):
1. **forces the pair onto a side** by sending it dust GAIN — `balanceOf(pair)` instantly shrinks ~35% with no GAIN actually leaving the pool;
2. calls the pair's permissionless **`skim()` + `sync()`** to commit that fake, smaller balance as the new GAIN reserve — `k` collapses, the marginal GAIN price explodes;
3. sells a trivial amount of GAIN and walks off with almost the entire WETH reserve: **6,432,936,950,955,627,431 wei ≈ 6.4329 WETH** (pool 6.599 → 0.166; some report ~18 ETH).

**Loss: ~6.43 WETH (~$18K).** Bug class: **broken AMM invariant via a token whose `balanceOf` is path-dependent/manipulable (rebase "side" accounting) combined with permissionless `skim()`/`sync()`**.

| Field | Value |
|---|---|
| Date | Feb 2024 (fork 19,277,619; tx 19,277,620) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `GAIN` (GainOS) `0xdE59b88abEFA5e6C8aA6D742EeE0f887Dab136ac` (v0.8.7) |
| Victim pool | GAIN/WETH pair `0x31d80EA33271891986D873B397d849A92EF49255` |
| Flash source | Uni V3 USDT/WETH `0xc7bBeC68…67D4` |
| Attacker | EOA `0x0000000f…dcab` / contract `0x9a4b9fd3…8d0f` |
| Attack tx | `0x7acc896b8d82874c67127ff3359d7437a15fdb4229ed83da00da1f4d8370764e` |
| Loss | **+6.4329 WETH** |
| Bug class | Path-dependent `balanceOf` side divisor |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GAIN_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GAIN_exp" (rewrite)

Dust GAIN pushes pair onto SideA → `balanceOf` −35% → `skim/sync` → sell → **+6.4329 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-GAIN_exp` forks Ethereum at block **19,277,619**:

- PoC: attacker end balance 6,432,936,950,955,627,431 ≈ **6.4329 WETH** (tx `0x7acc896b…764e`).
- Registry notes: classes `vuln/logic/state-update · vuln/logic/incorrect-state-transition`.
