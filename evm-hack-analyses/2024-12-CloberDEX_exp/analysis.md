# 2024-12 — Clober DEX `Rebalancer` (Base): `burn()` computes the payout, burns shares, calls the caller-supplied `pool.strategy.burnHook(...)` — and only *afterwards* writes the decremented reserves — no allow-list, no `nonReentrant`: open a pool with `strategy = attacker contract`, re-enter `burn()` from `burnHook` while `reserveA/reserveB` still hold the pre-burn values: 133.71 WETH

**Incident summary:** Clober's **`Rebalancer`** (`0x6A0b87D6b74F7D5C92722F6a11714DBeDa9F3895`, Base) is an automated-market-making LP vault on top of Clober's `BookManager` (CLOB engine `0x382CCccbD3b142D7DA063bF68cd0c89634767F76`), an ERC6909 where each pool's LP position is one token id. A pool is a pair of opposite order-books; the vault tracks two reserves (`reserveA`, `reserveB`) per pool (IRebalancer:13-18, src_Rebalancer.sol). **`burn()`** (src_Rebalancer.sol:259-291) computes the payout from reserves, burns the shares, **calls `pool.strategy.burnHook(...)`**, and only *afterwards* writes the decremented reserves back to storage. The `strategy` is an **arbitrary address the caller supplies** when opening a pool via `open(...)` (104-116) — no allow-list, no `nonReentrant`, and the hook fires *before* the reserve write-back. So an attacker opens a pool with `strategy = own contract` and re-enters `burn()` from inside `burnHook` while `reserveA/reserveB` still hold the *pre-burn* (full) values: both the outer and the re-entrant inner burn divide their withdrawal against the **same un-decremented reserve**, so the vault pays out far more than the shares are worth.

Attack (Base, tx `0x8fcdfcded45100437ff94801090355f2f689941dca75de9a702e01670f361c04`; attacker EOA `0x012Fc6377F1c5CCF6e29967Bce52e3629AaA6025`, contract `0x32Fb1BedD95BF78ca2c6943aE5AEaEAAFc0d97C1`; flash source Morpho Blue `0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb`):
1. flash-loans `2 × rebalancerWETH = 267.42 WETH` from Morpho Blue and deploys a worthless `FakeToken` (free supply);
2. **opens** a fresh WETH ⇄ FakeToken pool with `strategy = attacker contract`;
3. mints LP with 267.42 WETH + 267.42 FAKE → 267.42 LP shares; the vault now holds its original **133.71 WETH** plus the deposited 267.42 = 401.12 WETH;
4. **burns 133.71 LP** — reentrancy makes the vault pay 267.42 WETH to the inner burn and 133.71 WETH to the outer burn = **401.12 WETH total**, emptying it;
5. repays the flash loan, unwraps the leftover 133.71 WETH; net **133.71 WETH (~$501K)**.

**Loss: ~$501K (133.71 WETH).** Bug class: **reentrancy via attacker-controlled `burnHook` (hook before state update; arbitrary strategy, no guard)**.

| Field | Value |
|---|---|
| Date | December 2024 |
| Chain / block | Base |
| Vulnerable contract | `Rebalancer` `0x6A0b87D6b74F7D5C92722F6a11714DBeDa9F3895` |
| Victim pool | The WETH/quote pool (133.71 WETH `reserveB`) |
| Flash source | Morpho Blue `0xBBBBBbbB…FFCb` (267.42 WETH) |
| Attacker | EOA `0x012Fc637…6025` / contract `0x32Fb1Bed…97C1` |
| Attack tx | `0x8fcdfcded45100437ff94801090355f2f689941dca75de9a702e01670f361c04` |
| Loss | **133.71 WETH (~$501K)** |
| Bug class | Reentrancy via `burnHook` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CloberDEX_exp* reproduction, 2024-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CloberDEX_exp" (rewrite)

Open pool with own strategy → `burn` calls `burnHook` before reserve update → re-enter burn → double payout.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-CloberDEX_exp` reproduces the incident:

- PoC: 267.42 WETH flash; burn pays 267.42 + 133.71 = 401.12 WETH; **+133.71 WETH** (tx `0x8fcdfcde…1c04`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations`.
