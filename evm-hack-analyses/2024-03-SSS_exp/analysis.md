# 2024-03 — SSS (Blast): `_update` writes `_balances[to] = toBalance` (a **stale snapshot** taken before the sender debit) — with `from == to` the second write **overwrites** the first with `balance + amount`, so every self-transfer **doubles** the balance; 71,467 SSS → 17 doublings → 9.37e33, burn down under the pair's `uint112` ceiling: drain 1,393.21 WETH

**Incident summary:** **`SSS`** (`0xdfDCdbC789b56F99B0d0692d14DBC61906D9Deed`, Blast, Solidity 0.8.20, optimizer 1/200) is a Blast-native ERC-20 (555.555 trillion supply) with a tax/limit layer over OpenZeppelin's ERC-20 (2% buy/sell tax skimmed to the contract, `_taxApply` lines 203-225; per-tx limit `maxAmountPerTx = maxAmountPerAccount = 0.05% of supply` while `limitEnabled`, `_preCheck`/`_postCheck` 151-178). Its overridden `_update` writes the recipient balance from a **stale snapshot** taken *before* the sender side was debited: `fromBalanceBeforeTransfer = _preCheck(from, to, amount)` → `_balances[from] = fromBalanceBeforeTransfer - amount` → `_balances[to] = toBalance` (where `toBalance = balance_before + amount`). When `from == to` (a self-transfer), the second assignment **overwrites** the first with `balance_before + amount` — every self-transfer **doubles** the caller's balance out of thin air. `totalSupply` is untouched, so printed balances and real supply diverge; the pair and router trust `balanceOf()`.

Attack (Blast, block **1,110,245**, **Mar 21, 2024**, tx `0x62e6b906bb5aafdc57c72cd13e20a18d2de3a4a757cd2f24fde6003ce5c9f2c6`; attacker EOA `0x6a89a8C67B5066D59BF4D81d59f70C3976faCd0A`, contract `0xDed85d83Bf06069c0bD5AA792234b5015D5410A9`; SSS/WETH Thruster pair `0x92F32553cC465583d432846955198F0DDcBcafA1`):
1. borrows 1 WETH (flash; `vm.deal` in PoC) and buys a trivial **71,467 SSS** from the pool;
2. calls `SSS.transfer(self, balance)` **17 times** — each doubles: 71,467 → 9.37×10³³;
3. **burns** the surplus (4.43×10³³) so the remaining 4.937×10³³ SSS sits just below the pair's `uint112` overflow ceiling (5.19×10³³) and just above what's needed to buy out almost the entire WETH reserve;
4. swaps → **+1,393.206961 WETH (~$4.8M)**.

**Loss: 1,393.21 WETH (~$4.8M).** Bug class: **broken accounting in `_update` — `from == to` (self-transfer) doubles the balance instead of leaving it unchanged**.

| Field | Value |
|---|---|
| Date | Mar 21, 2024 (block **1,110,245**) |
| Chain / block | Blast |
| Vulnerable contract | `SSS` `0xdfDCdbC789b56F99B0d0692d14DBC61906D9Deed` (0.8.20) |
| Victim pool | SSS/WETH Thruster pair `0x92F32553cC465583d432846955198F0DDcBcafA1` |
| Attacker | EOA `0x6a89a8C6…Cd0A` / contract `0xDed85d83…10A9` |
| Attack tx | `0x62e6b906bb5aafdc57c72cd13e20a18d2de3a4a757cd2f24fde6003ce5c9f2c6` |
| Loss | **+1,393.21 WETH** |
| Bug class | Self-transfer balance doubling |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SSS_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SSS_exp" (rewrite)

Buy 71,467 SSS → 17 self-transfers double balance → burn to just under uint112 cap → swap → **1,393.21 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-SSS_exp` forks Blast at block **1,110,245**:

- PoC: 17 doublings to 9.37e33; remaining 4.937e33 scanned under 5.19e33 ceiling; net **+1,393.206961 WETH** (tx `0x62e6b906…f2c6`).
- Registry notes: classes `vuln/logic/state-update · vuln/arithmetic/overflow`.
