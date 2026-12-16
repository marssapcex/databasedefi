# 2023-08 — Curve `UnderlyingBurner.execute()`: permissionless fee burn into the 3pool with **`min_mint_amount = 0`** — imbalance the pool so it mostly holds USDT, let the burner deposit ~227k USDT at a punitive rate, rebalance and redeem: 36,700.27 USDT sandwich profit

**Incident summary:** Curve's **`UnderlyingBurner`** (`0x786B374B5eef874279f4B7b4de16940e57301A58`, **Vyper 0.2.8**, opt 1) accumulates DAI/USDC/USDT protocol fees; anyone may call its public **`execute()`** to dump that balance into the 3pool as liquidity, forwarding the 3CRV to the fee distributor. The fatal line (line 182) is `StableSwap(TRIPOOL).add_liquidity(amounts, 0)` — **`min_mint_amount = 0`: no slippage guard**. Curve StableSwap penalizes deposits that worsen the pool's balance, so an attacker who pre-imbalances the pool can make the burner accept a punitive LP rate, donating the difference to existing LPs (the attacker).

Attack (Ethereum mainnet, fork block **17,823,542**, ~**1 August 2023**, tx `0xd493c73397952049644c531309df3dd4134bf3db1e64eb6f0b68b016ee0bffde`; attacker EOA `0xccc526e2433db1eebb9cbf6acd7f03a19408278c`, contract `0x915dff6707bea63daea1b41aa5d37353229066ba`; 3pool `0xbEbc44782C7dB0a1A60Cb6fe97d0b483032FF1C7`, LP `0x6c3F90…6E490`; Balancer flash loan + Aave v2/v3 + Cream loans, ~$200M working capital):
1. **pre-imbalance** the 3pool so the coins the burner is *not* holding (DAI, USDC) are nearly depleted while the coin it *is* mostly holding (USDT) is in massive surplus;
2. let `execute()` deposit its ~227k USDT (+dust DAI/USDC) — with `min_mint_amount = 0` the deposit goes through far below fair value, **donating** the difference to existing LPs;
3. **rebalance** by adding back the DAI/USDC removed in step 1, redeem LP for USDT;
4. unwinds all loans → **+36,700.27 USDT (~$36.7K)**.

**Loss: ~$36,700 (36,700.27 USDT).** Bug class: **permissionless AMM deposit with zero slippage protection (`min_mint_amount = 0`) → MEV sandwich**.

| Field | Value |
|---|---|
| Date | ~August 1, 2023 (fork block **17,823,542**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `UnderlyingBurner` `0x786B374B5eef874279f4B7b4de16940e57301A58` (Vyper 0.2.8, opt 1) |
| Victim pool | Curve 3pool `0xbEbc44782C7dB0a1A60Cb6fe97d0b483032FF1C7` (Vyper 0.2.4) |
| Attacker | EOA `0xccc526e2…278c` / contract `0x915dff67…66ba` |
| Attack tx | `0xd493c73397952049644c531309df3dd4134bf3db1e64eb6f0b68b016ee0bffde` |
| Loss | **+36,700.27 USDT (~$36.7K)** |
| Bug class | Zero-slippage `add_liquidity` sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CurveBurner_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CurveBurner_exp" (rewrite)

Imbalance 3pool → burner `add_liquidity(amounts, 0)` donates USDT → rebalance + redeem → **36,700.27 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-CurveBurner_exp` forks Ethereum at block **17,823,542**:

- PoC: `add_liquidity(amounts, 0)` at line 182; **+36,700.27 USDT** (tx `0xd493c733…ffde`).
- Registry notes: classes `vuln/defi/sandwich-attack · vuln/defi/slippage · vuln/access-control/missing-auth`.
