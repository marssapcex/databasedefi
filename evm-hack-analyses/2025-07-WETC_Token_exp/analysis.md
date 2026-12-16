# 2025-07 — WETC Token (BSC): buy tax is **100%** (90%+10%) so `skim(pair)` returns ~0 WETC but drops the pair's real balance below `reserve1`; then `sync()` commits it — repeat transfer-in → skim → sync to crush the WETC reserve from 2,849,424 → 912 while USDT stays 351,588: 101,395 USDT

**Incident summary:** `WETC` (`0xE7f12B72bfD6E83c237318b89512B418e7f6d7A7`, BSC, v0.8.17, optimizer 200; OZ `ERC20` + `AccessControlEnumerable` with a hand-rolled transfer-tax on `_transfer`) taxes any transfer **out of the pair** as a "buy" (`transferBuy`, contracts_WETC.sol:104-117) and any transfer **into** the pair as a "sell" (`transferSell`:119-138); at the attacked block `buyPercent = [9000, 1000]` — **90% + 10% = 100%** of the bought amount is siphoned to two fee wallets, leaving the buyer 0. **Exploit:** PancakeSwap's `skim(to)` (PancakePair.sol:483-488) sends the pair's excess WETC (balance − reserve) to `to` via `WETC.transfer`, which the token taxes as a buy at 100% — the excess leaves to the fee wallets, the recipient gets ~0, **and the pair's real WETC balance drops far below its recorded `reserve1`**. A subsequent `sync()` (:491-493) overwrites `reserve1` with the tiny balance. Repeat transfer-in → skim → sync to crush the WETC reserve while the USDT-side reserve is pinned (broken AMM invariant via fee-on-transfer + permissionless `skim`/`sync`; also `_isLiquidity` :191-204 compares reserve0 to balance).

Attack (BSC, block **54,333,337**, **2025-07-17**, tx `0x2b6b411adf6c452825e48b97857375ff82b9487064b2f3d5bc2ca7a5ed08d615`; attacker EOA/contract `0x7e7c1f0d567c0483f85e1d016718e44414cdbafe`; USDT/WETC pair `0x8e2cc521b12dEBA9A20EdeA829c6493410dAD0E3`; PancakeV3 flash `0x92b7807bF19b7DDdf89b706143896d05228f3121`, 1,000,000 USDT, 0.01% fee):
1. flash-borrows 1,000,000 USDT (repays 1,000,100);
2. repeats transfer-WETC-in → `skim` → `sync` — crushing the pool's WETC reserve **2,849,424 → 22,795 → 912** while the USDT reserve stays at **351,588**;
3. sells WETC back into the wrecked pool for **351,495 USDT**;
4. attacker ends with **101,421.95 USDT**; net **+101,395.40 USDT (~$101K)**.

**Loss: ~$101K (101,395.4 USDT).** Bug class: **broken AMM invariant via fee-on-transfer token + permissionless `skim`/`sync` reserve desync**.

| Field | Value |
|---|---|
| Date | 2025-07-17 (block **54,333,337**) |
| Chain / block | BSC |
| Vulnerable contract | `WETC` `0xE7f12B72bfD6E83c237318b89512B418e7f6d7A7` (v0.8.17) |
| Victim pool | USDT/WETC pair `0x8e2cc521b12dEBA9A20EdeA829c6493410dAD0E3` |
| Flash source | PancakeV3 `0x92b7807bF19b7DDdf89b706143896d05228f3121` |
| Attacker | `0x7e7c1f0d…bafe` |
| Attack tx | `0x2b6b411adf6c452825e48b97857375ff82b9487064b2f3d5bc2ca7a5ed08d615` |
| Loss | **+101,395.40 USDT** |
| Bug class | 100% tax skim/sync desync |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-WETC_Token_exp/WETC_Token_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "WETC_Token_exp" (rewrite)

Flash 1M USDT → skim/sync loop crushes WETC reserve 2.85M → 912 (USDT 351,588 stays) → sell WETC for 351,495 USDT → +101,395 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-WETC_Token_exp` forks BSC at block **54,333,337**:

- PoC: attacker USDT after **101,421.95**; net **+101,395.40** (tx `0x2b6b411a…d615`).
- Registry notes: classes `vuln/defi/slippage · vuln/oracle/price-manipulation`.
