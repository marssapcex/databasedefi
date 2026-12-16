# 2024-07 — GAX Swap (BSC): the swap entry (selector `0x6c99d7c8`) takes **three raw `uint256`s** — `amountIn` GAX pulled to a treasury, then `USDT.transfer(caller, amountOut)` — with **no price or relation enforced** between them: call it with dust-in and `amountOut = balanceOf(this)`: 49,583.844 USDT

**Incident summary:** The vulnerable contract `0xdb4b73Df2F6dE4AFCd3A883efE8b7a4B0763822b` (BSC, unverified, ~0.8.23) is a simple "sell GAX, receive USDT" desk. Its swap entry point (selector `0x6c99d7c8`) takes **three raw `uint256` arguments** — effectively `swap(uint256 amountIn, uint256 amountOut, uint256 /*unused*/)`: (1) it pulls `amountIn` **GAX** (`0xD5d63074A39Bc0202E828B044C02c6F4d2f75c76`, verified, v0.8.0) from the caller via `GAX.transferFrom(caller, treasury, amountIn)`, forwarding it to a treasury EOA `0x30BC1F2F…`; (2) it then pays the caller `amountOut` **USDT** via `USDT.transfer(caller, amountOut)`. There is **no relationship enforced between `amountIn` and `amountOut`** — no price, no rate, no min/max — so the caller fully controls the payout amount.

Attack (BSC, block **40,375,925**, **2024-07-11** 09:32:04 UTC, tx `0x368f842e79a10bb163d98353711be58431a7cd06098d6f4b6cbbcd4c77b53108`; attacker EOA `0x8cCF2860f38FC2F4a56dec897C8c976503fCB123`, contract `0x64B9D294CD918204D1eE6bcE283edb49302Ddf7e`, which deploys `0xa901FDA83E9906e6177f3A3f7B85f13f68723326` in-tx):
1. calls `swap(amountIn = dust GAX, amountOut = 49,583.844 USDT, 0)`;
2. the contract pulls the dust GAX to the treasury and transfers its **entire USDT balance — 49,583.844 USDT (`0x55d3…7955`)** — to the attacker;
3. net attacker profit: **+49,583.844 USDT (~$49.6K)**, 0 GAX spent.

**Loss: ~$49,583.84.** Bug class: **missing input-vs-output validation in a swap function — caller fully controls the payout amount ("arbitrary withdrawal / broken swap pricing")**.

| Field | Value |
|---|---|
| Date | 2024-07-11 (block **40,375,925**) |
| Chain / block | BSC |
| Vulnerable contract | GAX swap desk `0xdb4b73Df2F6dE4AFCd3A883efE8b7a4B0763822b` (unverified) |
| Drained asset | USDT `0x55d398326f99059fF775485246999027B3197955` (49,583.844) |
| Token "sold" | GAX `0xD5d63074A39Bc0202E828B044C02c6F4d2f75c76` |
| Attacker | EOA `0x8cCF2860…B123` / contract `0x64B9D294…Df7e` |
| Attack tx | `0x368f842e79a10bb163d98353711be58431a7cd06098d6f4b6cbbcd4c77b53108` |
| Loss | **49,583.844 USDT** |
| Bug class | Caller-controlled `amountOut` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GAX_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GAX_exp" (rewrite)

`swap(dust GAX, 49,583.844 USDT, 0)` → no price check → contract pays out its whole USDT balance.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-GAX_exp` forks BSC at block **40,375,925**:

- PoC: **+49,583.844 USDT**, 0 GAX net (tx `0x368f842e…3108`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/logic/price-calculation`.
