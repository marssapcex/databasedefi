# 2025-03 — SWT (Avalanche): the token exposes a public `burn(address from, uint256 amount)` with **no authorization**, so anyone can burn the AMM pair's own SWT reserve down to 1 wei, then `sync()`: the WAVAX side stays put and a dust SWT balance redeems it: 0.40 WAVAX

**Incident summary:** **SWT** (`0x3f274117f86808D7682BB313Fa31a1583c5028Aa`, Avalanche C-Chain, **unverified** — bytecode only) is a plain ERC-20 paired against WAVAX in a standard Uniswap-V2-style pair (`0x8234…c5CF`). Besides standard transfers it ships **`burn(address from, uint256 amount)`** which debits `from`'s balance and decrements total supply, emitting `Transfer(from, 0, amount)` — with **no allowance/owner check**: the attacker passes the *pair address* as `from`. A Uniswap-V2 pair trusts that its balances change only through its own entrypoints; a token with a permissionless `burn` breaks that (missing auth / state-update / price-manipulation).

Attack (Avalanche, block **58,875,928**, **March 2025**, tx `0xd9e0d9b45f6a77415d9ec9458ad5f5616ded362da0e0f19b8f41f2bc0afae4b5`; attacker EOA `0x000000B2695002B00A7b8016f03c91284a22Ec05`, contract `0x92FE9F31E8C96e5C13E5f113FD6288d3a1514103`):
1. seeds 0.5 AVAX, swaps it for 10 SWT;
2. calls `swt.burn(pair, pairSwtBalance − 1)` — collapses the pair's SWT reserve (~6.4…e18) to **1 wei**;
3. calls `pair.sync()` — the pair accepts its SWT reserve as 1 wei while the WAVAX reserve (~0.8957 WAVAX) stays;
4. sells its SWT into the degenerate pool; ends with **0.895666623240713064** (attacker net **~0.3957 WAVAX after the 0.5 AVAX seed**, ~0.40 WAVAX drained).

**Loss: ~0.40 WAVAX.** Bug class: **public `burn(address, uint256)` lets anyone burn an arbitrary holder's tokens (here the AMM pair), collapsing the pair's reserve before `sync()`**.

| Field | Value |
|---|---|
| Date | March 2025 (block **58,875,928**) |
| Chain / block | Avalanche C-Chain |
| Vulnerable contract | SWT `0x3f274117f86808D7682BB313Fa31a1583c5028Aa` (unverified) |
| Attacker | EOA `0x000000B2695002B00A7b8016f03c91284a22Ec05` / contract `0x92FE9F31E8C96e5C13E5f113FD6288d3a1514103` |
| Attack tx | `0xd9e0d9b45f6a77415d9ec9458ad5f5616ded362da0e0f19b8f41f2bc0afae4b5` |
| Loss | **~0.40 WAVAX** (pair held ~0.8957 WAVAX) |
| Bug class | Permissionless `burn(from)` + `sync()` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-unverified_3f27_exp/unverified_3f27_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_3f27_exp" (rewrite)

Buy 10 SWT → `swt.burn(pair, reserve−1)` → `sync()` → sell → ~0.40 WAVAX.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-unverified_3f27_exp` reproduces the exploit:

- PoC: attacker 0 → 0.895666623240713064 AVAX; pair WAVAX reserve ends at 1 wei (tx `0xd9e0d9b4…e4b5`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/state-update · vuln/defi/price-manipulation`.
