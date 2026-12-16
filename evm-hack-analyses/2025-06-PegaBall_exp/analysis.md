# 2025-06 — PegaBall (ETH): `buyGamesFrom` is `payable` but **never checks `msg.value`** — its only guard is `hasETHBalance`: `_msgSender().balance >= gamePrice * _gameAmount`, which a flash loan satisfies while the tickets are actually paid from the contract's own balance; the self-transfer and vendor/referrer cuts become free: 0.579 ETH

**Incident summary:** PegaBall (`PegaBallV1Implementation` `0x29003DD6B9970AD658314fFFB61E42F352C41630` behind a `PegaBall` proxy, Ethereum, Solc 0.8.x) is an on-chain PowerBall-style lottery; tickets are bought through `buyGames`/`buyGamesFrom`, both `payable`, meant to require `amount * gamePrice` of ETH as `msg.value`. **The implementation never checks `msg.value`** — the only payment guard is the `hasETHBalance(_gameAmount)` modifier, which reverts if `_msgSender().balance < gamePrice * _gameAmount`. After that check, the purchase is **self-funded from the contract balance** (self-transfer + vendor/referrer cuts distributed from the contract's ETH) — incorrect state transition / broken logic / unchecked return value.

Attack (Ethereum mainnet, fork block **22,626,977**, **June 2025**, tx `0x3cecc3f347edff1d27a0c929f2e7a4c04522afb3a74e24db94684cb6b51b1d65`; attacker EOA `0x28a8cB85d9d2C9ee536931De22Fe80e3EfEa3bD6`, contract `0x60cbAA2594B2494fce81444697F10701E7B78a31`):
1. flash-borrows **0.7 WETH** from the Uniswap V2 WETH/USDT pair only to satisfy `_buyer.balance >= price` — the borrowed ETH is never actually spent on tickets;
2. registers as vendor/referrer;
3. calls **`buyGamesFrom` 129 times** with (near) zero `msg.value` — each call self-funds the ticket from the contract's balance and pays the attacker's vendor/referrer cuts;
4. drains vendor + referrer cuts: **~0.579 ETH (~$1,512.85)**.

**Loss: ~0.579 ETH (~$1,512.85).** Bug class: **`payable` purchase function trusts the buyer's wallet balance instead of `msg.value`; the contract self-funds the tickets**.

| Field | Value |
|---|---|
| Date | June 2025 (fork block **22,626,977**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | PegaBall impl `0x29003DD6B9970AD658314fFFB61E42F352C41630` (proxy PegaBall) |
| Attacker | EOA `0x28a8cB85…3bD6` / contract `0x60cbAA25…8a31` |
| Attack tx | `0x3cecc3f347edff1d27a0c929f2e7a4c04522afb3a74e24db94684cb6b51b1d65` |
| Loss | **~0.579 ETH (~$1,512.85)** |
| Bug class | Missing `msg.value` check |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-PegaBall_exp/PegaBall_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "PegaBall_exp" (rewrite)

Flash 0.7 WETH for balance check → self-register vendor → 129× `buyGamesFrom` with 0 value → 0.579 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-PegaBall_exp` forks Ethereum at block **22,626,977**:

- PoC: 129 free ticket purchases; **~0.579 ETH (~$1,512.85)** (tx `0x3cecc3f3…1d65`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/access-control/broken-logic · vuln/dependency/unchecked-return-value`.
