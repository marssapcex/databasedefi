# 2022-10 — HPAY (Hedge Pay): `setToken(address)` on the staking "bonus" pool is public — stake worthless junk, flip the token to HPAY, withdraw 29.4M HPAY out of the pool and sell it for 114.43 WBNB

**Incident summary:** The **HPAY "bonus" staking contract** `MintableAutoCompundRelockBonus` — proxy `0xF8bC1434f3C5a7af0BE18c00C675F7B034a002F0`, impl `0xE9bc03Ef08E991a99F1bd095a8590499931DcC30` (Solidity v0.8.9, optimizer 1 run) — exposes a **public, completely unauthenticated setter**:

```solidity
function setToken(address _addr) public {        // no onlyRole / onlyOwner
    configuration.stakingToken = ERC20(_addr);
    configuration.rewardsToken = ERC20(_addr);
}
```

`stakingToken` is what the contract pulls in on `stake()` and pays back on `withdraw()`. The pool's *internal accounting* (`_balances`, `_totalSupply`) is a single **token-agnostic** set of numbers that just counts units. So on **~17 October 2022** (BSC, fork block **22,280,853**; EOA `0xaB74FBd735Cd2ED826b64e0F850a890930A91094`, contracts `0xe3eA6e35A6F88DB9d342352B056139803A94b586` and `0x10FC0476a67c84D8b8ddb143a0fE9eE207b71d2C`):
1. **`setToken(SHIT)`** — point the pool at a freshly-minted worthless ERC20;
2. **`stake(100,000,000 SHIT)`** — the pool credits `_balances = 98,000,000` (after a 2% stake tax) of "stake units", costing nothing;
3. **`setToken(HPAY)`** — flip the staking/reward token to the **real HPAY** (`0xC75aa1Fa199EaC5adaBC832eA4522Cff6dFd521A`) without touching `_balances`;
4. **`withdraw(30,000,000)`** — the pool now pays **29,400,000 HPAY** (after a 2% unstake tax) out of the contract's HPAY balance (which it can even mint, holding `MINTER_ROLE`);
5. dump the 29.4M HPAY into the **HPAY/WBNB pair** `0xa0A1E7571F938CC33daD497849F14A0c98B30FD0` → **114.43 WBNB**.

No flash loan, no price manipulation, no oracle game — just an admin function left public. **Loss: ~114.43 WBNB drained from the HPAY/WBNB pair in the simplified PoC (real attack ≈115.98 BNB total across multiple txs).** Bug class: **missing access control on a critical setter → token confusion (stake worthless token, withdraw valuable token)**.

| Field | Value |
|---|---|
| Date | ~17 October 2022 (fork block **22,280,853**) |
| Chain / block | BSC |
| Vulnerable contract | `MintableAutoCompundRelockBonus` proxy `0xF8bC1434f3C5a7af0BE18c00C675F7B034a002F0`, impl `0xE9bc03Ef08E991a99F1bd095a8590499931DcC30` (v0.8.9, optimizer 1) |
| Looted asset | `HPAY` (Hedge Pay) `0xC75aa1Fa199EaC5adaBC832eA4522Cff6dFd521A` |
| Victim pool | HPAY/WBNB pair `0xa0A1E7571F938CC33daD497849F14A0c98B30FD0` |
| Attacker | EOA `0xaB74FBd735Cd2ED826b64e0F850a890930A91094`; contracts `0xe3eA6e35A6F88DB9d342352B056139803A94b586`, `0x10FC0476a67c84D8b8ddb143a0fE9eE207b71d2C` |
| Attack tx | Multiple txs (`bscscan.com/txs?a=0xab74…1094`) |
| Loss | **~114.43 WBNB** (PoC); real ≈115.98 BNB across txs |
| Bug class | Missing access control on a critical setter → token confusion |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HPAY_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **ACai** — HPAY exploit analysis (Chinese) — <https://www.cnblogs.com/ACaiGarden/p/16872933.html>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. DeFiHackLabs — "HPAY_exp" (rewrite)

The HPAY "bonus" staking contract `MintableAutoCompundRelockBonus` exposes a **public, unauthenticated** `setToken(address _addr)` that sets both `configuration.stakingToken` and `configuration.rewardsToken`. `stakingToken` is what the contract pulls in on `stake()` and pays out on `withdraw()`, and the internal accounting (`_balances`, `_totalSupply`) is token-agnostic. The attacker:

1. `setToken(SHIT)` — points the pool at a freshly-minted worthless ERC20.
2. `stake(100,000,000 SHIT)` — pool credits `_balances = 98,000,000` after a 2% stake tax; free.
3. `setToken(HPAY)` — flips the staking/reward token to the **real** HPAY without touching `_balances`.
4. `withdraw(30,000,000)` — the pool transfers **29,400,000 HPAY** (after a 2% unstake tax) from its HPAY balance (it holds `MINTER_ROLE` on HPAY).
5. Dumps 29.4M HPAY into the HPAY/WBNB pair → **114.43 WBNB**.

Net profit: **+114.43 WBNB** from **0 WBNB** and a free junk token — no flash loan, no price manipulation.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-HPAY_exp` forks BSC at block **22,280,853**:

- PoC: `setToken(SHIT)` → `stake(100M SHIT)` → `setToken(HPAY)` → `withdraw(30M)` → 29.4M HPAY → dump into pair `0xa0A1…0FD0` → **114.43 WBNB**.
- Registry notes: impl v0.8.9 optimizer 1 run; bug class "missing access control on a critical setter → token confusion (stake worthless token, withdraw valuable token)"; ACai analysis link.
