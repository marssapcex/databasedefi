# 2023-06 — Abracadabra MIM `ZeroXStargateLPSwapper`: `swap()` forwards caller-supplied `swapData` verbatim to the 0x proxy, which holds an **infinite USDT allowance** from the swapper — craft `sellToLiquidityProvider(..., recipient = attacker, full balance)` and drain the swapper's residual 17,975.14 USDT for 17,991.96 MIM

**Incident summary:** **`ZeroXStargateLPSwapper`** (`0xa5564a2d1190a141CAC438c9fde686aC48a18A79`, Solidity v0.8.16, optimizer 200 runs) is an Abracadabra/MIM helper that liquidates a Stargate-LP position by redeeming the LP for USDT, swapping USDT→MIM through the **0x/Matcha aggregator proxy**, and re-depositing MIM to BentoBox. The fatal line: `(bool success, ) = zeroXExchangeProxy.call(swapData)` — `swapData` is **caller-controlled opaque bytes** forwarded verbatim, while the constructor granted the 0x proxy an **infinite (`type(uint256).max`) allowance** on the underlying token. Anyone calling `swap()` can make the 0x proxy spend the swapper's USDT with **the attacker's EOA as output recipient**.

Attack (Ethereum mainnet, block **17,521,638**, 16 June 2023, tx `0x2c9f87e285026601a2c8903cf5f10e5b3655fbd0264490c41514ce073c42a9c3`; attacker EOA `0x9d4fD681AacBc49D79c6405C9aA70d1afd5aCCF3`, contract `0x26fe84754a1967d67b7befaa01b10d7b35bbaf0a`):
1. **seeds** a trivial position (3 USDT-worth of Stargate LP) into DegenBox to the swapper's account, so the swapper has a tiny `shareFrom` to redeem and `swap()` doesn't revert;
2. **calls `swap()`** with hand-crafted `swapData` = `sellToLiquidityProvider(USDT, MIM, CurveLiquidityProvider, attackerEOA, sellAmount = swapper's full USDT balance, …)`;
3. the 0x proxy, spending the swapper's infinite-approved USDT, sells **17,975.14 USDT** for **17,991.96 MIM** delivered to the attacker — the swapper's residual liquidation balance is gone (~$17K).

**Loss: ~$17K (17,991.96 MIM; 17,975.14 USDT drained).** Bug class: **arbitrary external call with attacker-controlled calldata + standing infinite approval (recipient hijack)**.

| Field | Value |
|---|---|
| Date | June 16, 2023 (block **17,521,638**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ZeroXStargateLPSwapper` `0xa5564a2d1190a141CAC438c9fde686aC48a18A79` (v0.8.16, opt 200) |
| Victim funds | ~17,975 USDT + infinite USDT approval to 0x proxy |
| Attacker | EOA `0x9d4fD681…CCF3` / contract `0x26fe8475…f0a` |
| Attack tx | `0x2c9f87e285026601a2c8903cf5f10e5b3655fbd0264490c41514ce073c42a9c3` |
| Loss | **17,991.96 MIM (~$17K)** |
| Bug class | Arbitrary `swapData` call + infinite allowance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MIMSpell_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MIMSpell_exp" (rewrite)

`zeroXExchangeProxy.call(swapData)` with caller bytes + infinite USDT approval = attacker-directed swap. Seed 3 USDT LP, call `swap` with `sellToLiquidityProvider(recipient=attacker, 17,975 USDT)` → **17,991.96 MIM**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-MIMSpell_exp` forks Ethereum at block **17,521,638**:

- PoC: seed LP → `swap(swapData)` → **17,991.956694335799894602 MIM** (tx `0x2c9f87e2…a9c3`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth · vuln/logic/missing-allowance`.
