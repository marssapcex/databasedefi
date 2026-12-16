# 2024-04 — NGFS (FENGSHOU, BSC): three "uniswap proxy" helpers form a permissionless privilege-escalation chain — `delegateCallReserves()` (public, one-time latch) sets `_uniswapV2Proxy = msg.sender` → `setProxySync()` sets `_uniswapV2Library` → `reserveMultiSync(addr, amount)` credits `_balances[addr] += amount` with no supply accounting: mint 1.92B NGFS and sell for 95,902 USDT

**Incident summary:** **`NGFSToken`** (FENGSHOU / NGFS, `0xa608985f5b40CDf6862bEC775207f84280a91E3A`, BSC, Solidity v0.8.24, optimizer 200) is an Ownable fee-on-transfer token with an anti-bot mechanism that ships three "uniswap proxy" helper functions whose access checks form a **bootstrap chain any unprivileged caller can walk**:
1. **`delegateCallReserves()`** (NGFSToken.sol:485-490) is fully permissionless — its only guard is a one-time latch `uniswapV2Dele`, still `false`: it sets **`_uniswapV2Proxy = msg.sender`**;
2. **`setProxySync(address)`** (413-420) only requires `msg.sender == _uniswapV2Proxy` — now the attacker — and sets `_uniswapV2Library = <attacker>`;
3. **`reserveMultiSync(addr, amount)`** (521-527) only requires `msg.sender == _uniswapV2Library` — now the attacker — and executes `_balances[addr] = _balances[addr].air(amount)` where `air(a,b) = a + b` (SafeMath.sol:65-70): a **direct credit of `amount` tokens with no `totalSupply` increment and no `Transfer` event**.

Attack (BSC, block **38,167,372**, **Apr 25, 2024** ~09:51 UTC, tx `0x8ff764dde572928c353716358e271638fa05af54be69f043df72ad9ad054de25`; attacker EOA `0xd03d360dfc1dac7935e114d564a088077e6754a0`, contract `0xc73781107d086754314f7720ca14ab8c5ad035e4`; NGFS/USDT pair `0x687756C50f6B3172E29DF21C2537c37086b679A5`):
1. walks the chain (`delegateCallReserves` → `setProxySync` → `reserveMultiSync`) and mints itself **1,919,552,117.75 NGFS** — exactly the NGFS reserve held by the USDT pair;
2. sells the whole bag into the pool via PancakeSwap;
3. takes **95,902.28 USDT** of the pool's ~192,045 USDT reserve — zero starting NGFS cost; ~**$190K total** across USDT + WBNB pools live.

**Loss: ~$95,902 this leg; ~$190K total.** Bug class: **broken access control / privilege escalation → un-collateralized arbitrary mint (`_balances[x] += amount`, no `totalSupply` accounting, attacker-controllable gate)**.

| Field | Value |
|---|---|
| Date | Apr 25, 2024 (block **38,167,372**) |
| Chain / block | BSC |
| Vulnerable contract | `NGFSToken` `0xa608985f5b40CDf6862bEC775207f84280a91E3A` (v0.8.24) |
| Victim pool | NGFS/USDT pair `0x687756C50f6B3172E29DF21C2537c37086b679A5` |
| Attacker | EOA `0xd03d360d…54a0` / contract `0xc7378110…35e4` |
| Attack tx | `0x8ff764dde572928c353716358e271638fa05af54be69f043df72ad9ad054de25` |
| Loss | **+95,902.28 USDT** |
| Bug class | Permissionless access chain → arbitrary mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NGFS_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NGFS_exp" (rewrite)

`delegateCallReserves` → `setProxySync` → `reserveMultiSync` mints 1.92B NGFS → sell → **+95,902 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-NGFS_exp` forks BSC at block **38,167,372**:

- PoC: 1,919,552,117.75 NGFS minted; **+95,902.28 USDT** (tx `0x8ff764dd…de25`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/arithmetic/overflow`.
