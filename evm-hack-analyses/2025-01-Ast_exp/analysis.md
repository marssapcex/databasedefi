# 2025-01 — AST Token (BSC): fee-on-transfer "liquidity tracking" in `_transfer` — a spoofable add-counter (`checkLiquidityAdd`) makes the token burn **pool reserves twice** on `skim`: 65,145 BUSD

**Incident summary:** **`AST`** (`0xc10E0319337c7F83342424Df72e73a70A29579B2`, BSC, Solidity v0.8.28, optimizer 200) is a fee-on-transfer token that tries to detect liquidity adds/removes by watching balances inside its `_transfer` hook. The detection logic is broken in two compounding ways: **a spoofable add-counter** — `checkLiquidityAdd` (sol1_ASTToken.sol:692-705) can be tricked into believing liquidity was added — which makes the "liquidity tracking" burn **pool reserves twice** when the pool is `skim`med (broken AMM invariant via faulty fee-on-transfer liquidity tracking). The attacker's BUSD before repay: 30,080,146.198; final attacker BUSD: 65,146.198.

Attack (BSC, block **45,964,640** (fork **45,964,639**), **2025-01-21**, tx `0x80dd9362d211722b578af72d551f0a68e0dc1b1e077805353970b2f65e793927`; attacker EOA `0x56f77AdC522BFfebB3AF0669564122933AB5EA4f`, contract `0xaaE196b6E3f3Ee34405e857e7bfb05D74c5cf775`; victim pool BUSD/AST PancakeSwap V2 pair `0x5ffEc8523A42BE78B1Ad1244fA526f14B64bA47a`):
1. triggers the spoofable `checkLiquidityAdd` path;
2. `skim` the pair so the faulty liquidity tracking burns the pool's reserves a second time;
3. drains the pair: net **≈65,145.198 BUSD (~$65K)** (30,000,001.00 available; 30,080,146.198 before repay → 65,146.198 after, minus the 1 BUSD seed).

**Loss: ~$65,000 (65,145 BUSD).** Bug class: **broken AMM invariant via faulty fee-on-transfer "liquidity tracking" that burns pool reserves on `skim`**.

| Field | Value |
|---|---|
| Date | 2025-01-21 (block **45,964,640**) |
| Chain / block | BSC |
| Vulnerable contract | `AST` `0xc10E0319337c7F83342424Df72e73a70A29579B2` (v0.8.28) |
| Victim pool | BUSD/AST pair `0x5ffEc8523A42BE78B1Ad1244fA526f14B64bA47a` |
| Attacker | EOA `0x56f77AdC…EA4f` / contract `0xaaE196b6…f775` |
| Attack tx | `0x80dd9362d211722b578af72d551f0a68e0dc1b1e077805353970b2f65e793927` |
| Loss | **≈65,145 BUSD** |
| Bug class | Spoofable liquidity-add tracking |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Ast_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Ast_exp" (rewrite)

Spoof add-counter → `skim` triggers double burn of pool reserves → drain BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-Ast_exp` forks BSC at block **45,964,639**:

- PoC: 30,000,001.00 BUSD available; attacker 30,080,146.198 pre-repay → 65,146.198 final; **≈+65,145.198 BUSD** (tx `0x80dd9362…3927`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/logic/missing-check`.
