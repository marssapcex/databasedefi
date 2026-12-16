# 2025-04 — AIRWA (BSC): `setBurnRate(uint256)` (selector `0x189d165e`) is **public with no `onlyOwner`**, and the transfer hook burns a fraction of a **targeted balance** then calls `pair.sync()` — set 980 (98%), `transfer(pair, 0)` burns 99.999% of the *pair's* AIRWA and syncs while 34,205 BSC-USD stays: sell 12.83 AIRWA into the degenerate pool: ~56.73 BNB

**Incident summary:** **AIRWA** (`0x3Af7DA38C9F68dF9549Ce1980eEf4AC6B635223A`, BSC, unverified) is a fee/burn token paired against BSC-USD (`0x55d3…7955`) in PancakeSwap V2 pair `0xc3551400c032cB0556dee1AD1dC78D1cbC64B7bb`. On-chain: `burnRate` (storage slot 18) = 0 before the attack; **`setBurnRate(uint256)` selector `0x189d165e` is present with no access control**; `burnRate()` getter `0xbed99850`. When a transfer fires, the token burns a fraction of a *targeted balance* and **calls `pair.sync()`** so the pair adopts the freshly-reduced AIRWA balance as its reserve — a broken AMM invariant via a permissionless, balance-targeted burn + forced sync.

Attack (BSC, block **48,050,724**, **~April 3, 2025**, tx `0x5cf050cba486ec48100d5e5ad716380660e8c984d80f73ba888415bb540851a4`; attacker EOA `0x70f0406e0a50c53304194b2668ec853d664a3d9c`, contract `0x2a011580f1b1533006967bd6dc63af7ae5c82363`; TenArmor reference):
1. buys a small amount of AIRWA (0.1 BNB → ~12.83 AIRWA);
2. calls **`setBurnRate(980)`** — a 98% burn rate with internal compounding, destroying essentially the entire balance it touches;
3. calls **`transfer(pair, 0)`** — a zero-value transfer to the pair: the hook burns **99.999%** of the *pair's* AIRWA balance (7,894.47 AIRWA → **80,839 wei**) and `sync()`s; the pair now believes its AIRWA reserve is 80,839 wei while still holding all **34,205 BSC-USD**;
4. calls `setBurnRate(0)`, then sells its 12.83 AIRWA into the degenerate pool → pulls out virtually all 34,205 BSC-USD;
5. swaps BSC-USD → WBNB → unwraps **57.33 WBNB** → forwards to EOA; net **≈ +56.73 BNB (~$34.2K)** (PoC EOA framing 57.24 BNB) for a 0.1 BNB seed — no flash loan, one transaction.

**Loss: ~56.73 BNB (~$34.2K).** Bug class: **broken AMM invariant via a permissionless, balance-targeted token burn applied to a pool's balance + forced `sync()`**.

| Field | Value |
|---|---|
| Date | ~April 3, 2025 (block **48,050,724**) |
| Chain / block | BSC |
| Vulnerable contract | `AIRWA` `0x3Af7DA38C9F68dF9549Ce1980eEf4AC6B635223A` (unverified) |
| Victim pool | AIRWA/BSC-USD pair `0xc3551400c032cB0556dee1AD1dC78D1cbC64B7bb` |
| Attacker | EOA `0x70f0406e…3d9c` / contract `0x2a011580…2363` |
| Attack tx | `0x5cf050cba486ec48100d5e5ad716380660e8c984d80f73ba888415bb540851a4` |
| Loss | **≈ +56.73 BNB (~$34.2K)** |
| Bug class | Permissionless `setBurnRate` + burn-from-pair + sync |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-AIRWA_exp/AIRWA_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "AIRWA_exp" (rewrite)

`setBurnRate(980)` → `transfer(pair, 0)` burns pair's AIRWA to 80,839 wei + sync → `setBurnRate(0)` → sell 12.83 AIRWA → 57.33 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-AIRWA_exp` forks BSC at block **48,050,724**:

- PoC: pair 7,894.47 AIRWA → 80,839 wei; 34,205 BSC-USD drained → 57.33 WBNB; **≈+56.73 BNB** (tx `0x5cf050cb…51a4`).
- Registry notes: classes `vuln/access-control/missing-modifier · vuln/oracle/price-manipulation`.
