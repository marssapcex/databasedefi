# 2025-04 — FlyLong (FLG) (BSC): `tokenMarketing(addr)` needs only `addr.balance < 100000` wei to set `exemptTeam[addr] = true` (the admin flag), and `tradingTake(addr, amount)` then does a raw **`liquiditySwapFrom[addr] = amount`** balance overwrite — set the pair's FLG balance to ~1e31 and swap out: 1.73 BNB

**Incident summary:** **FlyLong** (FLG, `0x9cA66a67dC3d77bEb59DC11cAf96677843797c08`, BSC, verified `^0.8.2`, heavily obfuscated "honeypot" token, deployed via PancakeSwap V2 router `0x10ED43C7…6024E`, fixed supply at construction) keeps a custom `liquiditySwapFrom` mapping as its "real" balance ledger (`balanceOf` reads it); privileged paths are gated by `shouldTo()` = `require(exemptTeam[_msgSender()])` (FlyLong.sol:223-225). **Two functions are gated only by a weak, self-grantable flag**: (1) `tokenMarketing(addr)` requires nothing but `addr.balance < 100000` wei (≈0.0001 BNB) and then sets `exemptTeam[addr] = true` — the admin flag; (2) `tradingTake(addr, amount)` — gated by `shouldTo()`, i.e. now satisfied — does `liquiditySwapFrom[isMarketing] = swapAuto`, a raw unconditional balance overwrite of any address to any value. So an attacker makes itself admin, then calls `tradingTake(pair, 9999999999999999999999999900000)` to set the pair's FLG balance to ~1e31, satisfying the pair's post-swap balance check for free (missing auth / broken logic / state update / price manipulation).

Attack (BSC, block **48,768,031**, **2025-04**, tx `0x45f6a7df540933b3d2b1a275fcbfc146bbd48934ffb6635c4839d8590a9efc88`; attacker EOA `0xD4E11065267421F88C0Cf7A7791D84D8Fdd7D42B`, contract `0xC8e256A41d0Ac7fd8d9ac31C0Ae1942dC5EF8419`):
1. calls `tokenMarketing(attackerContract)` — passes the trivial BNB-balance check → `exemptTeam = true`;
2. calls `tradingTake(pair, ~1e31)` — overwrites the pair's FLG ledger balance;
3. swaps the inflated FLG for the pool's WBNB: pair had 1,726,035,104,006,254,735 wei WBNB and 99,999,999,999,999,999,999,999,999 wei FLG;
4. attacker receives **1,725,862,500,49…** — net **+1.7258625 BNB** (~1.73 BNB).

**Loss: ~1.73 BNB.** Bug class: **anyone can become an `exemptTeam` admin and then write an arbitrary `balanceOf` for any address, satisfying the pair's post-swap balance check for free**.

| Field | Value |
|---|---|
| Date | 2025-04 (block **48,768,031**) |
| Chain / block | BSC |
| Vulnerable contract | FlyLong `0x9cA66a67dC3d77bEb59DC11cAf96677843797c08` (`^0.8.2`) |
| Attacker | EOA `0xD4E11065…D42B` / contract `0xC8e256A4…8419` |
| Attack tx | `0x45f6a7df540933b3d2b1a275fcbfc146bbd48934ffb6635c4839d8590a9efc88` |
| Loss | **+1.7258625 BNB** |
| Bug class | Public admin grant + arbitrary balance write |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-flylong_exp/flylong_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "flylong_exp" (rewrite)

`tokenMarketing(attacker)` → `exemptTeam` → `tradingTake(pair, ~1e31)` → swap → 1.73 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-flylong_exp` forks BSC at block **48,768,031**:

- PoC: **+1.7258625 BNB** (tx `0x45f6a7df…fc88`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/logic/state-update · vuln/oracle/price-manipulation`.
