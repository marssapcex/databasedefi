# 2025-07 — Stepp2p (BSC): `cancelSaleOrder` refunds `remaining` and sets `active = false` **but never zeroes `remaining`**, and `modifySaleOrder(subtract)` has **no `require(sale.active)`** — modify an already-cancelled order to refund the same deposit a second time: 43,782.41 USDT

**Incident summary:** `Stepp2p` (`0x99855380E5f48Db0a6BABeAe312B80885a816DCe`, BSC, v0.8.28, optimizer disabled) is an Ownable + ReentrancyGuard USDT escrow for off-chain P2P trades: `createSaleOrder(amount)` pulls USDT and stores a `Sale { seller, totalAmount, remaining, receivedFee, sellFee, active:true }`; `cancelSaleOrder(saleId)` (:101-144 → 146-165 region) refunds `sale.remaining` and sets `active = false` **but never zeroes `sale.remaining` or `totalAmount`**; `modifySaleOrder(saleId, amount, isPositive)` in its subtract branch checks only caller is seller and `sale.remaining >= _modifyAmount` — **it has no `require(sale.active)` check** — then refunds `_modifyAmount` USDT. Since cancel left `remaining` untouched, the seller calls `modifySaleOrder(saleId, remaining, false)` on the already-cancelled order and gets a **second full refund**. The extra payout comes from everyone else's open orders (missing check / incorrect state transition / double-spend).

Attack (BSC, block **54,653,987**, **July 20, 2025**, tx `0xe94752783519da14315d47cde34da55496c39546813ef4624c94825e2d69c6a8`; attacker EOA `0xd7235d08a48cbd3f63b9faa16130f2fdb50b2341`, contract `0x399eff46b7d458575ebbbb572098e62e38f3c993`; PancakeSwap V3 USDC/USDT flash `0x4f31Fa980a675570939B737Ebdde0471a4Be40Eb`):
1. flash-loans **50,000 USDT**;
2. `createSaleOrder(43,782.41)` — depositing almost the whole contract's USDT balance, `remaining = 43,782.41`;
3. `cancelSaleOrder(4796)` — refund #1 of 43,782.41, `active → false`, but `remaining` stays 43,782.41;
4. `modifySaleOrder(4796, 43,782.41, false)` — refund #2 of the same deposit; repays the flash;
5. net **+43,757.405928 USDT (~$43.8K)**.

**Loss: ~$43.8K (43,782.41 USDT).** Bug class: **broken state invariant — missing `active` guard lets a cancelled order be "modified" and refunded a second time**.

| Field | Value |
|---|---|
| Date | 2025-07-20 (block **54,653,987**) |
| Chain / block | BSC |
| Vulnerable contract | `Stepp2p` `0x99855380E5f48Db0a6BABeAe312B80885a816DCe` (v0.8.28) |
| Flash source | PancakeSwap V3 `0x4f31Fa980a675570939B737Ebdde0471a4Be40Eb` |
| Attacker | EOA `0xd7235d08…2341` / contract `0x399eff46…c993` |
| Attack tx | `0xe94752783519da14315d47cde34da55496c39546813ef4624c94825e2d69c6a8` |
| Loss | **+43,757.41 USDT (~$43.8K)** |
| Bug class | Double-refund on cancelled order |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-Stepp2p_exp/Stepp2p_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Stepp2p_exp" (rewrite)

Flash 50,000 USDT → create order 43,782.41 → cancel refunds #1 → modify subtract refunds #2 → +43,757.41 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-Stepp2p_exp` forks BSC at block **54,653,987**:

- PoC: **+43,757.405928 USDT** net (tx `0xe9475278…c6a8`).
- Registry notes: classes `vuln/logic/missing-check · vuln/logic/incorrect-state-transition`.
