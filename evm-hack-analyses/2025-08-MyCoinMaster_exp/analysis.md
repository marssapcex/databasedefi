# 2025-08 — MyCoinMaster (BSC): `buyBYAdmin(...)` lacks the `onlyAdmin` guard every other privileged path has — anyone can mint free MYC (1% airdrop) to themselves, then public `swap()` redeems it for the pool's USDT at the fixed admin price: 653.63 USDT

**Incident summary:** MyCoinMaster (MYC, 9 decimals) is a BSC "buy-now, release-over-time" token sale behind an OZ `TransparentUpgradeableProxy` (`0xEF9A10D6abFd5D3aA345a008c0F9132Ce4b23E70`, impl `MycoinmasterV7`, verified `^0.8.10`). Public `buy(tokens, sponsor, buyType)` takes BNB/USDT, locks the purchased MYC, and mints a **1% unlocked airdrop** directly to the buyer (`tokenContract.mintTokens(msg.sender, airdopAmount)`). Public `swap(tokens)` pulls MYC and pays USDT out of the pool at the admin-fixed `tokenPriceUsd` (less 0.5%). All sensitive config uses `require(msg.sender == admin, "No Permission")` — **but `buyBYAdmin(...)` lacks that `onlyAdmin` guard**: a permissionless function that mints MYC to the caller for free (missing auth / missing modifier / incorrect state transition).

Attack (BSC, block **65,555,696**, **2025-08**, tx `0x57865009e1cfb7516240eb901342f3b434c2a2754e14604c838024ffe2e191a7`; attacker EOA `0xEBE15A67e37203563d0D99AafAf06eCf41305FbA`, contract `0x436322d4a854E89cDdaFF00C2c1cB72015f37ca1`):
1. calls `buyBYAdmin(...)` — free mint of a 1%-airdrop sized amount (1e12 MYC ≈ 1,200 whole MYC) to the attack contract;
2. calls public `swap(uint)` to redeem the free MYC for the victim contract's USDT at the fixed admin price;
3. victim USDT 653.781332 → 0.1513320043; attack contract USDT 0 → **653.63 USDT (~$653.49)**.

**Loss: ~$653.49 (653.63 USDT).** Bug class: **permissionless `buyBYAdmin(...)` mints free MYC to any caller and `swap(...)` redeems it for the victim's USDT**.

| Field | Value |
|---|---|
| Date | 2025-08 (block **65,555,696**) |
| Chain / block | BSC |
| Vulnerable contract | MycoinmasterV7 proxy `0xEF9A10D6abFd5D3aA345a008c0F9132Ce4b23E70` (`^0.8.10`) |
| Attacker | EOA `0xEBE15A67…5FbA` / contract `0x436322d4…7ca1` |
| Attack tx | `0x57865009e1cfb7516240eb901342f3b434c2a2754e14604c838024ffe2e191a7` |
| Loss | **653.63 USDT (~$653.49)** |
| Bug class | Unguarded `buyBYAdmin` mint |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-MyCoinMaster_exp/MyCoinMaster_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "MyCoinMaster_exp" (rewrite)

`buyBYAdmin` free mint → `swap` redeems for pool USDT → 653.63 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-MyCoinMaster_exp` forks BSC at block **65,555,696**:

- PoC: victim USDT 653.781332 → 0.1513320043; **653.63 USDT** to attacker (tx `0x57865009…91a7`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/incorrect-state-transition`.
