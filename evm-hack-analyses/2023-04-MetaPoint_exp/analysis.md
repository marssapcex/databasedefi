# 2023-04 — MetaPoint (POT): each per-user "wallet" contract exposes a public no-arg `approve()` whose body is `POT.approve(msg.sender, type(uint256).max)` — call the wallet and you become its unlimited spender; 8,961.18 POT from 10 wallets → 83.95 WBNB (~$24K; ~$166K total)

**Incident summary:** **MetaPoint** deployed a per-user **"wallet" contract** for each participant in its mining/pre-sale program; each wallet holds the user's **POT** tokens (`0x3B5E381130673F794a5CF67FBbA48688386BEa86`, a standard OZ ERC20, Solidity v0.8.10, not itself the bug). To let the MetaPoint backend move those tokens, every wallet exposes a single external function — **`approve()`** (selector `0x12424e3f`) — whose entire body is `POT.approve(msg.sender, type(uint256).max);`. There is **no access control**: the wallet sets the *caller* as an **unlimited spender** of its own POT balance.

Attack (BSC, fork block **27,264,383**, 11 April 2023; reference txs invest `0xdb01fa33bf5b79a3976ed149913ba0a18ddd444a072a2f34a0042bf32e4e7995`, withdraw `0x41853747231dcf01017cf419e6e4aa86757e59479964bafdce0921d3e616cc67`; PoC `ContractTest` `0x7FA9385b…1496`):
1. **calls `approve()` on each victim wallet** → each grants the attacker `type(uint256).max` POT allowance over itself;
2. **`transferFrom(victim, attacker, balance)`** for each → pulls every wallet's POT out;
3. **dumps the looted POT** into the POT/USDT PancakePair `0x9117df9aA33B23c0A9C2C913aD0739273c3930b3` and routes POT→USDT→WBNB via PancakeRouter v2 `0x10ED43C718714eb63d5aA57B78B54704E256024E`, converting the stolen tokens into **83.947 WBNB**.

PoC: 10 funded wallets (one held 0, skipped), **8,961.18 POT** → **83.95 WBNB** (~$24K); SlowMist reports the wider MetaPoint incident at ~$166K total.

**Loss: ~$24K in the PoC (~$166K total per SlowMist).** Bug class: **missing access control — arbitrary/public approval (CWE-862) on user-wallet contracts**.

| Field | Value |
|---|---|
| Date | 2023-04-11 (fork block **27,264,383**) |
| Chain / block | BSC |
| Vulnerable contract | Per-user MetaPoint wallet contracts with public no-arg `approve()` (e.g. `0x724DbEA8A0ec7070de448ef4AF3b95210BDC8DF6`) |
| Stolen token | POT `0x3B5E381130673F794a5CF67FBbA48688386BEa86` (v0.8.10) |
| Liquidation pool | POT/USDT pair `0x9117df9aA33B23c0A9C2C913aD0739273c3930b3` |
| Reference txs | `0xdb01fa33bf5b79a3976ed149913ba0a18ddd444a072a2f34a0042bf32e4e7995`, `0x41853747231dcf01017cf419e6e4aa86757e59479964bafdce0921d3e616cc67` |
| Loss | **8,961.18 POT → 83.95 WBNB (~$24K; ~$166K total)** |
| Bug class | Public `approve()` sets caller as unlimited spender |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MetaPoint_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MetaPoint_exp" (rewrite)

Each MetaPoint user-wallet has `function approve() external { POT.approve(msg.sender, type(uint256).max); }` — anyone calls it and becomes the wallet's unlimited spender. The attacker called `approve()` on 10 wallets, `transferFrom`'d 8,961.18 POT, sold POT→USDT→WBNB for **83.947 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-MetaPoint_exp` forks BSC at block **27,264,383**:

- PoC: `approve()` × 10 wallets → `transferFrom` → PancakeSwap POT/USDT → **83.947 WBNB**.
- Registry notes: POT v0.8.10; classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
