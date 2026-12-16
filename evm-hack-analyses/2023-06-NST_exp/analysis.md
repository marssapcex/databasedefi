# 2023-06 — NST Swap: `sellNST` both `approve`s the seller for the payout **and** `transfer`s it — the dangling USDT allowance over the swap contract's own balance lets the seller `transferFrom` the entire float: 29,195.08 USDT

**Incident summary:** Milktech's **NST swap** contract (`0x9D101E71064971165Cd801E39c6B07234B65aa88`, unverified) is a fixed-price exchange between **USDT** (6 decimals, `0xc2132D05D31c914a87C6611C10748AEb04B58e8F`) and the company token **NST** (`0x83eE54ccf462255ea3Ec56Fa8dE6797d679276e7`, 4 decimals, Solidity v0.8.9 opt 1,000 — the token is not the bug), holding a USDT float to pay out sellers. On `sellNST` it pays the seller by **first `approve()`-ing them for the payout amount and then paying with a plain `transfer()`** — the `transfer` moves the money but the `approve` is never consumed or reset. The result is a **dangling allowance** over the swap contract's *own* USDT balance equal to the payout just received.

Attack (Polygon, fork block **43,430,814**, ~June 2023, tx `0xa1f2377fc6c24d7cd9ca084cafec29e5d5c8442a10aae4e7e304a4fbf548be6d`; attacker EOA `0xcb3585f3e09f0238a3f61838502590a23f15bb5b`, contract `0x3bb7a0f2fe88aba35408c64f588345481490fe93`; real attacker flash-loaned the 40k working capital from Balancer):
1. **buy**: deposits `40,000 USDT`; after a 3% fee the contract sends back `388,000.0000 NST` (`3,880,000,000` raw units);
2. **sell**: sells those 388,000 NST back; after 3% fee the contract pays `37,636 USDT` — and does **`approve(attacker, 37,636,000,000)`** on USDT **and** `transfer`s the same amount;
3. **drain**: uses the dangling 37,636 USDT allowance to `transferFrom(swapContract, attacker, 31,559.083207 USDT)`, emptying the float to ~0;
4. ended with **69,195.083207 USDT** from 40,000 → **+29,195.083207 USDT**.

**Loss: 29,195.083207 USDT (~$29,195).** Bug class: **leftover/dangling ERC-20 `approve()` over the contract's own reserves → reuse via `transferFrom`**.

| Field | Value |
|---|---|
| Date | ~June 2023 (fork block **43,430,814**) |
| Chain / block | Polygon |
| Vulnerable contract | NST swap `0x9D101E71064971165Cd801E39c6B07234B65aa88` (unverified) — `sellNST` |
| Tokens | USDT `0xc2132D05…8e8F` (6 dp) ↔ NST `0x83eE54cc…76e7` (4 dp, v0.8.9 opt 1000) |
| Attacker | EOA `0xcb3585f3…bb5b` / contract `0x3bb7a0f2…fe93` |
| Attack tx | `0xa1f2377fc6c24d7cd9ca084cafec29e5d5c8442a10aae4e7e304a4fbf548be6d` |
| Loss | **+29,195.083207 USDT** |
| Bug class | Dangling `approve()` on `sellNST` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NST_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NST_exp" (rewrite)

`buyNST` 40k USDT → 388,000 NST; `sellNST` pays 37,636 USDT **and** approves 37,636 → `transferFrom` 31,559.083207 USDT extra → **+29,195.083207 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-NST_exp` forks Polygon at block **43,430,814**:

- PoC: 40,000 USDT (Balancer flash) → buy/sell → dangling allowance → `transferFrom` 31,559.083207 USDT → **+29,195.083207 USDT** (tx `0xa1f2377f…be6d`).
- Registry notes: classes `vuln/logic/missing-allowance · vuln/logic/state-update · vuln/logic/incorrect-order-of-operations`.
