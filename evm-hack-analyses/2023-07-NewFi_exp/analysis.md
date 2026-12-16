# 2023-07 — NewFi / StakedV3: `Invest()` prices the deposit from live PancakeSwap V3 `slot0()` and passes a caller-supplied `quoteAmount` as the swap's `amountOutMinimum` — effectively zero slippage protection; flash 13.25M BUSD, push tick 29,796 → 32,209, harvest/decreaseLiquidity/re-mint at the manipulated price: +30,473.19 BUSD

**Incident summary:** **`StakedV3`** (`0xB8dC09Eec82CaB2E86C7EdC8DD5882dd92d22411`, Solidity v0.8.10, opt 200) is a single-token-deposit auto-farm wrapper around a PancakeSwap V3 concentrated position. On `Invest(...)` it reads the pool's **live on-chain spot price** (`slot0()` / QuoterV2) to decide how much to swap, then re-mints liquidity. Its internal `_swap()` (extracted source lines 828-884) derives `amountOutMinimum`/`amountInMaximum` from a **caller-controlled `quoteAmount`** (here `2`) — effectively zero slippage protection.

Attack (BSC, fork block **30,043,573**, ~17 July 2023, tx `0x557628123d137ea49564e4dccff5f5d1e508607e96dd20fe99a670519b679cb5`; attacker EOA `0x3a10408fd7a2b2a43bd14a17c0d4568430b93132`, contract `0x18703a4fd7b3688607abf25424b6ab304def2512`; victim PancakeSwap V3 USDT/BUSD 0.01% pool `0x4f3126d5DE26413AbDCF6948943FB9D0847d9818`, LP tokenId 138703):
1. **flash-borrows ~13.25M BUSD** across three PancakeSwap V3 pairs;
2. **swaps 12,000,000 BUSD → USDT** through the pool, pushing tick **29,796 → 32,209** (BUSD cheap vs USDT);
3. calls **`StakedV3.Invest(2, 1e18, 2, 1, 7, deadline)`**: id=2 `isFarm = true` → harvest, `decreaseLiquidity` (receiving 1,629 USDT + 2,097 BUSD at the manipulated price), then an **unprotected internal Swap + re-Mint** into a tick range computed from the manipulated `slot0`, locking protocol funds into a mispriced position;
4. **reverses** — swaps 11.82M USDT back to BUSD, restoring the pool; flash loans repaid; net **+30,473.19 BUSD (~$31K)**.

**Loss: ~$31K (30,473.19 BUSD).** Bug class: **flash-loan AMM price manipulation of an internal swap with no slippage protection + retail-supplied `amountOutMinimum`**.

| Field | Value |
|---|---|
| Date | ~July 17, 2023 (fork block **30,043,573**) |
| Chain / block | BSC |
| Vulnerable contract | `StakedV3` `0xB8dC09Eec82CaB2E86C7EdC8DD5882dd92d22411` (v0.8.10, opt 200) |
| Victim pool | PancakeSwap V3 USDT/BUSD 0.01% `0x4f3126d5DE26413AbDCF6948943FB9D0847d9818` (tokenId 138703) |
| Attacker | EOA `0x3a10408…3132` / contract `0x18703a4f…2512` |
| Attack tx | `0x557628123d137ea49564e4dccff5f5d1e508607e96dd20fe99a670519b679cb5` |
| Loss | **+30,473.19 BUSD (~$31K)** |
| Bug class | Unprotected internal V3 swap at spot price |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NewFi_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NewFi_exp" (rewrite)

13.25M BUSD flash → tick 29,796 → 32,209 → `Invest()` rebalances at manipulated price with `quoteAmount`-derived min-out → **+30,473.19 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-NewFi_exp` forks BSC at block **30,043,573**:

- PoC: 12M BUSD swap → `Invest(2, 1e18, 2, 1, 7, deadline)` → reverse swap → **30,473.19 BUSD** (tx `0x55762812…9cb5`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage · vuln/governance/flash-loan-attack`.
