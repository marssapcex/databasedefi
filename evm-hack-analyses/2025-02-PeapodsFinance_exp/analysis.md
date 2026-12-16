# 2025-02 — Peapods Finance (ETH): `TokenRewards.depositFromPairedLpToken(uint256, uint256)` is **`public` and unguarded**, market-sells the contract's whole pOHM balance at the **live V3 spot price**, and takes the caller's `_slippageOverride` directly (`999` → `amountOutMinimum = 0.1%`) — skew the pOHM/PEAS pool first, then call it: 141.11 pOHM ~$3.5K

**Incident summary:** Peapods Finance wraps assets into "pods" (index tokens, here **pOHM**, `0x88E08adB69f2618adF1A3FF6CC43c671612D1ca4`, `WeightedIndex`); each pod has a `StakingPoolToken` and **`TokenRewards`** (`0x7d48D6D775FaDA207291B37E3eaA68Cc865bf9Eb`, Solidity `^0.8.19`), paired against `PAIRED_LP_TOKEN` (pOHM) and paying `rewardsToken` **PEAS** (`0x02f92800F57BCD74066F5709F1Daa1A4302Df875`). Fee machinery (`DecentralizedIndex._feeSwap` → `ITokenRewards.depositFromPairedLpToken`, DecentralizedIndex.sol:189-222) accumulates pOHM, then `depositFromPairedLpToken()` (contracts_TokenRewards.sol:128-206) converts it via the **pOHM/PEAS Uni V3 1% pool** `0x5207BC61c2717EE9C385B93d3B8BeeA159ddF02E`. Two fatal properties: (1) it is **`public` and unguarded** — anyone can force the contract to market-sell its entire pOHM balance at any time; (2) **the caller chooses the slippage** — the second argument `_slippageOverride` is used directly (173-186): passing `999` sets `amountOutMinimum = _amountOut * (1000 − 999) / 1000` = **0.1%** of expected output. The swap executes at the live spot price, so an attacker who skews the pool first makes TokenRewards dump pOHM at a deliberately bad rate and captures the value on the other side — atomically inside one flash-swap callback.

Attack (Ethereum mainnet, block **21,800,591**, **Feb 2025**, tx `0x2c1a19982aa88bee8a5d9a5dfeb406f2bfe1cfc1213f20e91d91ce3b55c86cc5`; attacker EOA `0xedee6379fe90bd9b85d8d0b767d4a6deb0dc9dcf`; flash-swap source Uni V2 pair `0x80e9C48ec41AF7a0Ed6Cf4f3ac979f3538021608`):
1. flash-swaps **9,420 pOHM** out of the Uni V2 pair (repaid at callback end);
2. sells those 9,420 pOHM → **17,022.71 PEAS** into the V3 pool, pushing pOHM spot down / PEAS up;
3. calls **`depositFromPairedLpToken(0, 999)`** — `TokenRewards` (holding 375.68 pOHM) is forced to market-sell its entire pOHM at the skewed price with ~0.1% slippage floor;
4. unwinds/buys back and repays; drains **141.11 pOHM (~$3,500)** from the `TokenRewards` contract + pool. (Post-mortem: blog.solidityscan.com/peapods-finance-hack-analysis-bdc5432107a5.)

**Loss: ~$3,500 (141.11 pOHM).** Bug class: **permissionless forced swap + spot-vs-TWAP slippage bypass (caller-controlled `_slippageOverride`)**.

| Field | Value |
|---|---|
| Date | Feb 2025 (block **21,800,591**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `TokenRewards` `0x7d48D6D775FaDA207291B37E3eaA68Cc865bf9Eb` (`^0.8.19`) |
| Victim pool | pOHM/PEAS Uni V3 1% `0x5207BC61c2717EE9C385B93d3B8BeeA159ddF02E` |
| Tokens | pOHM `0x88E08adB…1ca4`; PEAS `0x02f92800…f875` |
| Attacker | EOA `0xedee6379…9dcf` |
| Attack tx | `0x2c1a19982aa88bee8a5d9a5dfeb406f2bfe1cfc1213f20e91d91ce3b55c86cc5` |
| Loss | **141.11 pOHM (~$3.5K)** |
| Bug class | Permissionless `depositFromPairedLpToken` + 999 slippage |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-PeapodsFinance_exp/PeapodsFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "PeapodsFinance_exp" (rewrite)

Flash-swap 9,420 pOHM → dump into V3 pool → `depositFromPairedLpToken(0, 999)` dumps 375.68 pOHM at skewed spot → capture spread.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-PeapodsFinance_exp` forks Ethereum at block **21,800,591**:

- PoC: 9,420 pOHM → 17,022.705134 PEAS; **141.11 pOHM** drained (~$3.5K; tx `0x2c1a1998…6cc5`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/spot-price`.
