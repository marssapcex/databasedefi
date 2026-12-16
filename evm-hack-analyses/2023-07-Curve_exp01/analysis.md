# 2023-07 — Curve pETH/ETH pool (Vyper 0.2.15): the `@nonreentrant('lock')` decorator was **mis-compiled** — `remove_liquidity`'s native-ETH `raw_call` fires after `balances[0]` is debited but before `totalSupply` is burned; re-enter `add_liquidity` in `receive()` and mint 82,182.76 LP against the stale supply: 6,107.41 WETH

**Incident summary:** The Curve `StableSwap` **pETH/ETH pool logic** (`0x6326DEbBAa15bCFE603d831e7D75f4fc10d9B43E`, **Vyper 0.2.15**; victim pool/LP `0x9848482da3Ee3076165ce6497eDA906E66bB85C5`, coins native ETH + pETH `0x836A808d…078c7`) decorates every state-mutating entry point with **`@nonreentrant('lock')`**. In Vyper **0.2.15 / 0.2.16 / 0.3.0** the compiler emitted **broken guard codegen**, so the lock does not actually prevent cross-function re-entry. `remove_liquidity` sends native ETH via `raw_call(_receiver, b"", value=value)` **after** debiting `balances[0]` but **before** decrementing `totalSupply` — `receive()` re-enters `add_liquidity` and sees a half-updated pool: reduced balances, stale (large) `totalSupply`.

Attack (Ethereum mainnet, fork block **17,806,055**, **30 July 2023**, tx `0xa84aa065ce61dbb1eb50ab6ae67fc31a9da50dd2c74eefd561661bfce2f1620c`; attacker EOA `0x6Ec21d1868743a44318c3C259a6d4953F9978538`, contract `0x466b85b49eC0c5c1eb402d5Ea3c4b88864Ea0F04`; 80,000 WETH Balancer flash loan, 0 fee):
1. `add_liquidity(40,000 ETH)` → mints **32,431.42 LP**;
2. `remove_liquidity(32,431.42 LP)` → mid-loop the pool `raw_call`s 34,316 ETH to the attacker;
3. in `receive()`, re-enter `add_liquidity(40,000 ETH)` → mints an **inflated 82,182.76 LP** (stale `totalSupply`, reduced balances);
4. the outer `remove_liquidity` finishes burning only the original 32,431 LP; total recovered **86,107.41**, net **+6,107.41 WETH** (~$11.4M TVL pool; part of the ~$73M aggregate Curve incident of July 30, 2023 — the ~$41M+ Vyper family event across crv/ETH, alETH, msETH, pETH…).

**Loss: 6,107.41 WETH from this pool.** Bug class: **cross-function reentrancy — Vyper compiler bug in the `@nonreentrant('lock')` guard (0.2.15 / 0.2.16 / 0.3.0)**.

| Field | Value |
|---|---|
| Date | July 30, 2023 (fork block **17,806,055**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | pETH/ETH pool logic `0x6326DEbBAa15bCFE603d831e7D75f4fc10d9B43E` (Vyper 0.2.15) |
| Victim pool / LP | `0x9848482da3Ee3076165ce6497eDA906E66bB85C5` |
| Attacker | EOA `0x6Ec21d18…8538` / contract `0x466b85b4…0F04` |
| Attack tx | `0xa84aa065ce61dbb1eb50ab6ae67fc31a9da50dd2c74eefd561661bfce2f1620c` |
| Loss | **+6,107.41 WETH** |
| Bug class | Vyper broken `@nonreentrant` compiler bug |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Curve_exp01* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Curve_exp01" (rewrite)

80K WETH flash → 40K ETH mint 32,431.42 LP → `remove_liquidity` → `receive()` re-enters `add_liquidity(40K)` → 82,182.76 LP minted against stale supply → **+6,107.41 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Curve_exp01` forks Ethereum at block **17,806,055**:

- PoC: 80K Balancer flash; recovered 86,107.41; **+6,107.41 WETH** (tx `0xa84aa065…620c`).
- Registry notes: bug class "Vyper `@nonreentrant` compiler bug (0.2.15/0.2.16/0.3.0)".
