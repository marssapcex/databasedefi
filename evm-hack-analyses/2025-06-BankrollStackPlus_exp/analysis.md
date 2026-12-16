# 2025-06 — Bankroll Network Stack Plus (ETH): `buyFor(address customer, uint256 amount)` calls `transferFrom(customer, …)` **with no `msg.sender == customer` check** — spend any victim's LINK allowance; each victim buy's fees feed `profitPerShare_`/`dividendBalance_` while the attacker holds the dominant share: 933.93 LINK (~$12.2K)

**Incident summary:** `BankrollNetworkStackPlus` (`0x7B3611B0afFC27d212A68293831d3B55354B802f`, Ethereum, Solidity `v0.4.26`, optimizer 200) is a POWH/Bankroll-network-style "dividend drip" contract priced 1:1 in **LINK** (`cToken`). Buys mint tokens 1:1 minus a fee (`purchaseTokens`: `_amountOfTokens = _incomingtokens - entryFee_`); every buy pays a 10% entry fee, 10% exit fee, and `allocateFees` splits the entry fee — 60% to the slow-drip `dividendBalance_`, 20% to an "instant" distribution that immediately raises `profitPerShare_`; dividends are `dividendsOf = ((int256)(profitPerShare_ * tokenBalanceLedger_[customer]) - payoutsTo_[customer]) / magnitude`. **The flaw: `buyFor(address customer, uint256 amount)`** pulls tokens via `transferFrom(customer, …)` against **any address the caller passes in**, with **no `msg.sender == customer` check** — anyone can spend any victim's LINK allowance (missing auth / incorrect state transition / fee manipulation).

Attack (Ethereum mainnet, fork block **22,734,354**, **June 2025**, tx `0x8905a0aca5849626c0de026c2d2894ddfa8060a27725221f01aac9fb0b3d6629`; attacker EOA `0x172dcA3e72E4643ce8B7932f4947347C1E49ba6D`, contract `0x92c56DD0c9EEE1Da9f68F6E0F70C4A77de7B2b3c`; flash-sourced LINK, modeled in the PoC as a `vm.prank` transfer):
1. the attacker is the dominant holder of the token's shares;
2. calls `buyFor(victim, amount)` for victims with LINK allowances — each call injects the victim's LINK (≈**819.02 LINK** total across victims) and the entry fee raises `profitPerShare_`/`dividendBalance_` for the attacker's dominant balance;
3. same-tx buy → sell → `withdraw()` captures the victim-funded dividends;
4. net **933.93 LINK (~$12,234.48)**.

**Loss: ~$12,234.48 (933.93 LINK).** Bug class: **`buyFor(address customer, uint256 amount)` pulls tokens via `transferFrom(customer, …)` against any address the caller passes in, with no `msg.sender == customer` check**.

| Field | Value |
|---|---|
| Date | June 2025 (fork block **22,734,354**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `BankrollNetworkStackPlus` `0x7B3611B0afFC27d212A68293831d3B55354B802f` (v0.4.26) |
| Attacker | EOA `0x172dcA3e…ba6D` / contract `0x92c56DD0…2b3c` |
| Attack tx | `0x8905a0aca5849626c0de026c2d2894ddfa8060a27725221f01aac9fb0b3d6629` |
| Loss | **933.93 LINK (~$12,234.48)** |
| Bug class | Unauthenticated `buyFor` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-BankrollStackPlus_exp/BankrollStackPlus_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BankrollStackPlus_exp" (rewrite)

`buyFor(victim, amount)` spends victim LINK → fees raise `profitPerShare_` for attacker's dominant shares → withdraw → 933.93 LINK.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-BankrollStackPlus_exp` forks Ethereum at block **22,734,354**:

- PoC: ~819.02 LINK victim allowance injected; **933.93 LINK net** (tx `0x8905a0ac…6629`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation`.
