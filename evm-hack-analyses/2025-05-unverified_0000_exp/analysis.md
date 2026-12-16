# 2025-05 — unverified BSC victim `0x0000…D0000` (mintTokens `0x88417d5c`): a public `mintTokens(uint256,bool,bool,(address,uint256)[])` sweeps arbitrary ERC20s held by the contract to `msg.sender` without any `owner()`/storage-owner check: ~5,658 USD

**Incident summary:** The unverified vanity-address contract `0x000004A70f92f1B22de1201aF76C48365D5D0000` (BSC) **is an `Ownable`-style contract** — `owner()` returns `0x2218FE64fCA8143A790EFD5d6192D09Ca3e11A98` — and custody-holds several ERC20s: at the fork block `59.878747 USDT` (`0x55d3…7955`), `2.005496… aBnbETH` (an interest-bearing aToken at `0x2E94…1E2…`), plus others. It exposes an admin-flavoured **`mintTokens(uint256,bool,bool,(address,uint256)[])` (selector `0x88417d5c`)** whose `(bool,bool)` flags suggest the author meant an owner-only distribution path — **but the function is public, has no `owner()`/storage-owner check, and transfers arbitrary ERC20 tokens held by the contract to `msg.sender`**. Missing auth / missing modifier / missing check — a pure permissionless token sweep, no flash loan, no price manipulation.

Attack (BSC, fork block **50,311,055**, **May 2025**, tx `0x7ca804d016be67c570a10a620b9ae3027fd6b03d0965da3ec78912be067af024`; attacker EOA `0x1491B276528531AD3F41DbE9B00387ABaC55c114`, contract `0x167d4A1658DD960B2945131Cd90ca4fdf0FAa242`):
1. calls the victim's `abi.encodeWithSelector(0x88417d5c, …)` (decoded `mintTokens(uint256,bool,bool,(address,uint256)[])`) listing the tokens to ship and the attacker as recipient;
2. the contract transfers its whole holdings of USDT, aBnbETH, etc., to the caller;
3. drained value reported ≈ **5,658.46 USD** (`@KeyInfo`; "reproduced drained balances below").

**Loss: ~5,658 USD.** Bug class: **public selector `0x88417d5c` (`mintTokens(...)`) transfers arbitrary ERC20 tokens held by the contract to `msg.sender` without any owner check**.

| Field | Value |
|---|---|
| Date | May 2025 (fork block **50,311,055**) |
| Chain / block | BSC |
| Vulnerable contract | `0x000004A70f92f1B22de1201aF76C48365D5D0000` (unverified; `owner()` = `0x2218…1A98`) |
| Attacker | EOA `0x1491B276…c114` / contract `0x167d4A16…a242` |
| Attack tx | `0x7ca804d016be67c570a10a620b9ae3027fd6b03d0965da3ec78912be067af024` |
| Loss | **~5,658.46 USD** |
| Bug class | Unguarded `mintTokens` sweep |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-unverified_0000_exp/unverified_0000_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_0000_exp" (rewrite)

Call public `mintTokens` (0x88417d5c) with attacker recipient → sweep USDT/aBnbETH/… → ~5,658 USD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-unverified_0000_exp` forks BSC at block **50,311,055**:

- PoC: victim held 59.878747 USDT + 2.005496 aBnbETH + …; **~5,658.46 USD** reported (tx `0x7ca804d0…f024`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/missing-check`.
