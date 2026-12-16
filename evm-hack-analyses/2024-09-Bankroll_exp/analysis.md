# 2024-09 — Bankroll Network Stack (BSC): `buyFor(address _customerAddress, uint buy_amount)` is **permissionless and funds the buy from that address's allowance** — call `buyFor(address(bankRoll), X)` so the contract **buys from itself**: `transferFrom(bankRoll, bankRoll, X)` moves nothing (its balance is unchanged, free to repeat) yet still runs the 10% entry fee through `allocateFees`, bumping `profitPerShare_` and paying the attacker **instant dividends**: loop 2,810× → +404.46 WBNB

**Incident summary:** **`BankrollNetworkStack`** (`0x564D4126AF2B195fFAa7fB470ED658b1D9D07A54`, BSC, Solidity **v0.4.26**) is a classic "dividend/staking pool" dapp in the PoWH/Bankroll lineage, denominated in WBNB: users buy pool tokens, and holders receive dividends from everyone's buy/sell fees via a global accumulator **`profitPerShare_`** (scaled by `magnitude = 2**64`; `tokenBalanceLedger_`, `tokenSupply_`). Every purchase pays a **10% entry fee**, one-fifth of which is paid out *instantly* to existing holders by bumping `profitPerShare_` (BankrollNetworkStack.sol:487-500). The fatal mistake: **`buyFor(address _customerAddress, uint buy_amount)` is permissionless and lets the caller direct a purchase to ANY address while funding it from that address's allowance** (200-216). The attacker calls `buyFor(address(bankRoll), …)` — making the contract buy from itself: `transferFrom(bankRoll, bankRoll, X)` moves WBNB from the contract **to the contract** (its balance doesn't change — free to repeat), yet each buy still runs the 10% fee through `allocateFees`, crediting 1/5 of the fee instantly to `profitPerShare_`, which the attacker (holding real tokens) collects as dividends.

Attack (BSC, block **42,481,611** (forked at **42,481,610**), **September 2024**, tx `0xd4c7c11c46f81b6bf98284e4921a5b9f0ff97b4c71ebade206cb10507e4503b0`; attacker EOA `0x4645863205b47a0a3344684489e8c446a437d66c`, contract `0x8f921e27e3af106015d1c3a244ec4f48dbfcad14`, created `0x40122cEcaAaD5dd1c1da4d8cEc42120565C547D7`; flash source PancakeSwap V3 WBNB pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`):
1. flash-borrows **16,000 WBNB**;
2. one real buy — `buyFor(attacker, 16,000)` → 14,400 pool tokens; this single buy mints **1,045.5 WBNB** of dividends;
3. loops **`buyFor(bankRoll, 16,413)` 2,810 times** — each iteration pumps `profitPerShare_`: dividends 1,045.5 → **3,452.46 WBNB**;
4. `sell()`s its 14,400 tokens (12,960 WBNB credited) and `withdraw()`s everything — pulling **16,412.46 WBNB** out of the contract, net **+404.46 WBNB** (≈412.46 WBNB drained incl. 8 flash fee).

**Loss: ~404.46 WBNB net (~412.46 WBNB).** Bug class: **broken dividend-accounting invariant — a holder credits itself dividends by funding *other* accounts' purchases with the contract's own money**.

| Field | Value |
|---|---|
| Date | September 2024 (block **42,481,611**) |
| Chain / block | BSC |
| Vulnerable contract | `BankrollNetworkStack` `0x564D4126AF2B195fFAa7fB470ED658b1D9D07A54` (v0.4.26) |
| Victim | The contract's WBNB balance |
| Flash source | V3 WBNB pool `0x36696169…2050` |
| Attacker | EOA `0x46458632…d66c` / contract `0x8f921e27…ad14` |
| Attack tx | `0xd4c7c11c46f81b6bf98284e4921a5b9f0ff97b4c71ebade206cb10507e4503b0` |
| Loss | **+404.46 WBNB (≈412.46 drained)** |
| Bug class | Self-buy dividend inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bankroll_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bankroll_exp" (rewrite)

`buyFor(bankRoll, X)` × 2,810 self-funded buys pump `profitPerShare_` → withdraw 16,412 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-Bankroll_exp` forks BSC at block **42,481,610**:

- PoC: 16,000 WBNB flash; 2,810 loop iterations; net **+404.46 WBNB** (tx `0xd4c7c11c…03b0`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/access-control/missing-validation`.
