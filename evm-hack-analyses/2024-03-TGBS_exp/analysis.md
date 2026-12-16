# 2024-03 — TGBS (BSC): the plain-transfer branch of `_transfer` calls `_burnPool()`, which **burns 0.3% of the pair's TGBS supply to the dead address** without touching WBNB — 1,600 self-transfers of 1 wei fire 1,600 burns in one tx, shrinking the pair's TGBS reserve ~99% (669,723 → ~5,472) while the WBNB side stays at 1,611.91: dump TGBS, repay the 1,229.94 WBNB flash loan, net 366.81 WBNB

**Incident summary:** **`TGBS`** (`0xedecfA18CAE067b2489A2287784a543069f950F4`, BSC, Solidity v0.8.17) is an ERC20 with a PancakeSwap-side tax engine in `_transfer` (contracts_tgbs.sol:874-907): buys (from == pair) take 5% to the token contract (requires `isOpenSwap` latch); sells (to == pair) run `_burnPool()` then `_swapAndLiquify()` first, then 5% fee to the contract and 95% to the pair; and the **plain-transfer branch** (neither side is the pair) just moves the tokens **and then calls `_burnPool()`** (lines 903-906). `_burnPool()` burns 0.3% of the pair's TGBS balance to the dead address — lowering `balanceOf(pair)` so the next `sync`/swap prices TGBS higher, while the WBNB reserve is untouched. Since the plain-transfer branch calls it on **every** transfer, an attacker can trigger it arbitrarily many times in one transaction — a repeated permissionless, un-compensated reserve burn.

Attack (BSC, block **36,725,819**, **Mar 6, 2024**, tx `0xa0408770d158af99a10c60474d6433f4c20f3052e54423f4e590321341d4f2a4`; attacker EOA `0xff1db040e4f2a44305e28f8de728dabff58f01e1`, contract `0x1a8eb8eca01819b695637c55c1707f9497b51cd9`; TGBS/WBNB pair `0x779a0E4799488d2fCAc65f5fb8Eb65dBbF08cE43`):
1. takes a **1,229.94 WBNB flash loan** and calls `TGBS.transfer(address(this), 1)` **1,600 times** in a single tx — each self-transfer re-enters `_transfer`, hits the plain-transfer branch and fires `_burnPool()`: **1,600 burns**, one 0.3% each;
2. the pool's TGBS reserve shrinks **~99%** (669,723 → ~5,472 TGBS) while its WBNB reserve stays at **1,611.91 WBNB** — the marginal TGBS price explodes;
3. dumps its (mostly fee-tax-exempt, cost-basis-inflated) TGBS back for ~1,596.74 WBNB;
4. after repaying the flash loan, profit **366.8063 WBNB (~$150K)**.

**Loss: 366.81 WBNB (~$150K).** Bug class: **broken AMM invariant via repeated permissionless, un-compensated reserve burns (`_burn(pair)` + `sync()`)**.

| Field | Value |
|---|---|
| Date | Mar 6, 2024 (block **36,725,819**) |
| Chain / block | BSC |
| Vulnerable contract | `TGBS` `0xedecfA18CAE067b2489A2287784a543069f950F4` (v0.8.17) |
| Victim pool | TGBS/WBNB pair `0x779a0E4799488d2fCAc65f5fb8Eb65dBbF08cE43` |
| Attacker | EOA `0xff1db040…01e1` / contract `0x1a8eb8ec…1cd9` |
| Attack tx | `0xa0408770d158af99a10c60474d6433f4c20f3052e54423f4e590321341d4f2a4` |
| Loss | **+366.81 WBNB** |
| Bug class | Repeated `_burnPool` via self-transfer |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TGBS_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TGBS_exp" (rewrite)

1,600× self-transfer(1 wei) → 1,600 × 0.3% pool burn → dump TGBS → **+366.81 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-TGBS_exp` forks BSC at block **36,725,819**:

- PoC: pair TGBS 669,723 → ~5,472; WBNB 1,611.91 untouched; flash 1,229.94 WBNB; net **+366.81 WBNB** (tx `0xa0408770…4f2a4`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/state-update`.
