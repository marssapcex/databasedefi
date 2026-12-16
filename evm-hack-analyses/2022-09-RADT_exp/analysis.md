# 2022-09 — RADT (TWN / RADT-DAO): `WRAP.withdraw(from, to, amount)` is callable by anyone with any `from`, so the pair's RADT reserve can be redistributed away, `sync()` locks in 4.31 RADT, and 78 RADT buys 90,012 USDT

**Incident summary:** **TWN** (token "RADT-DAO", `RADT`, `0xDC8Cb92AA6FC7277E3EC32e3f00ad7b8437AE883`, Solidity v0.8.15, optimizer 1 run) is a reflection-style token that **externalises its reward logic**: every `transfer`/`transferFrom` calls `_wrap.withdraw(from, to, amount)` on a permissionless **WRAP contract** — proxy `0x01112eA0679110cbc0ddeA567b51ec36825aeF9b` → impl `0x9122191d7B2CCF11a2600de4eafD6b8cD3D03a62`. That WRAP contract is what performs the fee-on-transfer/reward redistribution by moving RADT between holders — but **`WRAP.withdraw(from, to, amount)` is callable directly by anyone with arbitrary arguments**, with nothing restricting the caller to the token contract and nothing preventing `from`/`to` from being the AMM pair. The attacker calls `wrap.withdraw(<any holder>, <the RADT/USDT pair>, amount)` with a deliberately oversized `amount = RADT.balanceOf(pair) * 100 / 9`; the WRAP transfers the **pair's RADT balance out to other holders as "rewards"** — an *un-compensated* deletion of one side of the pool — then `pair.sync()` bakes the depleted RADT reserve in as ground truth.

Attack (registry POC, fork block **21,572,418**, Sep 2022):
1. flash-borrow **200,000 USDT** from a fee-free **DODO DPP `DPPAdvanced`** pool `0xDa26Dd3c1B917Fbf733226e9e71189ABb4919E3f`;
2. buy 1,000 USDT → **~78.49 RADT** (after the 8% reflection fee) to hold inventory; send **1 wei USDT** dust to the pair;
3. call **`wrap.withdraw(0x68Dbf…, pair, RADT.balanceOf(pair)*100/9)`** → the pair's RADT reserve falls from **8,078.34 → 4.31 RADT**, then **`pair.sync()`**;
4. **sell the ~78.49 RADT** into the degenerate pool → the pool pays out **90,012.35 USDT**;
5. repay the 200,000 USDT flash loan and keep **89,012.35 USDT profit**.

Victim pool: RADT/USDT PancakeSwap V2 pair `0xaF8fb60f310DCd8E488e4fa10C48907B7abf115e`. **Loss: ~$89,012 (89,012.35 USDT).** Bug class: **permissionless external "reflection/reward" hook that can move *any* holder's balance — used to drain the LP pair's reserve (broken AMM invariant)**. Fix: restrict `withdraw` to `msg.sender == token` and refuse `from`/`to` being a pair.

| Field | Value |
|---|---|
| Date | Sep 2022 (fork block **21,572,418**) |
| Chain / block | BSC |
| Vulnerable contract | `TWN` (RADT-DAO) `0xDC8Cb92AA6FC7277E3EC32e3f00ad7b8437AE883` (v0.8.15, optimizer 1 run) — external WRAP hook |
| Abused reward contract | WRAP proxy `0x01112eA0679110cbc0ddeA567b51ec36825aeF9b` → impl `0x9122191d7B2CCF11a2600de4eafD6b8cD3D03a62` — `withdraw(from, to, amount)` permissionless |
| Victim pool | RADT/USDT PancakeSwap V2 pair `0xaF8fb60f310DCd8E488e4fa10C48907B7abf115e` |
| Flash-loan source | DODO DPP `DPPAdvanced` `0xDa26Dd3c1B917Fbf733226e9e71189ABb4919E3f` (200,000 USDT, fee-free) |
| Attacker | PoC test contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; holder fed to `withdraw` `0x68Dbf1c787e3f4C85bF3a0fd1D18418eFb1fb0BE` |
| Attack tx | Sep 2022, BSC |
| Loss | **~$89,012** (89,012.35 USDT net; pair RESERVE RADT 8,078.34 → 4.31) |
| Bug class | Permissionless external reflection/reward hook that moves any holder's balance → drains the LP pair reserve |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RADT_exp* reproduction, 2022-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RADT_exp" (rewrite)

**TL;DR.** `TWN` (the `RADT-DAO` token) is a reflection-style token. Every `transfer`/`transferFrom` hands control to an **external, permissionless reward contract** via `_wrap.withdraw(from, to, amount)`. That `WRAP` contract is the thing that actually performs the fee-on-transfer/reward redistribution by moving RADT around between holders. The fatal flaw: **`WRAP.withdraw(from, to, amount)` is callable directly by anyone with arbitrary arguments.** Nothing restricts the caller to the token contract, and nothing prevents `from`/`to` from being the AMM pair. The attacker calls `wrap.withdraw(<any holder>, <the RADT/USDT pair>, amount)` with a deliberately oversized `amount` (`amount = RADT.balanceOf(pair) * 100 / 9`), and the WRAP responds by **transferring the pair's RADT balance out to other holders as "rewards"** — an un-compensated deletion of one side of the pool. A subsequent `pair.sync()` bakes the depleted RADT reserve in as ground truth.

Steps: flash-borrow **200,000 USDT** from the fee-free DODO DPP pool; buy 1,000 USDT → ~78.49 RADT (8% reflection fee); send 1 wei USDT dust to the pair; call `wrap.withdraw(0x68Dbf…, pair, RADT.balanceOf(pair)*100/9)` → the pair's RADT reserve falls **8,078.34 → 4.31**; `pair.sync()`; sell ~78.49 RADT → **90,012.35 USDT**; repay the loan → **89,012.35 USDT profit**.

**Background.** `TWN` is a minimal ERC-20 with one unusual design choice: it externalises its reflection/reward logic to a separate "WRAP" contract held in a private immutable-ish field `_wrap = IWRAP(0x01112eA0679110cbc0ddeA567b51ec36825aeF9b)`. On every balance movement the token calls into the WRAP:

```solidity
function transfer(address to, uint256 amount) public returns (bool) {
    address owner = _msgSender();
    _transfer(owner, to, amount);
    _wrap.withdraw(owner, to, amount);   // external reward hook on every transfer
    return true;
}
```

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-RADT_exp` forks BSC at block **21,572,418**:

- DODO DPP flash-borrow 200,000 USDT → buy ~78.49 RADT → call **`WRAP.withdraw(0x68Dbf…, 0xaF8f…115e, RADT.balanceOf(pair)*100/9)`** → **pair RADT 8,078.34 → 4.31** → `sync()` → sell 78.49 RADT → **90,012.35 USDT** → repay loan → **89,012.35 USDT net**.
- Registry notes: TWN Solidity v0.8.15, optimizer 1 run; bug class "permissionless external reflection/reward hook that can move any holder's balance — used to drain the LP pair's reserve".
