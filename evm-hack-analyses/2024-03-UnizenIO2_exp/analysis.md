# 2024-03 — Unizen "TradeAggregator" (2nd tx): `swap(Info, Call[])` trusts caller-supplied `calls[].target` / `calls[].data` verbatim and never checks they relate to the caller's own funds — hand it `VRA.transferFrom(holder, aggregator, holder.balance)` and the aggregator, holding `type(uint256).max` approvals, pulls it all and sweeps to `info.to`: 83,222.657 VRA

**Incident summary:** Unizen's **`TradeAggregator`** proxy (`0xd3f64BAa732061F8B3626ee44bab354f854877AC`, Solidity v0.8.2, optimizer 1/200; logic not source-verified, decompiled) is the on-chain settlement layer: the backend returns an `Info` struct plus a batch of `Call`s and the user submits `swap(Info info, Call[] calls)` (selector `0x1ef29a02`). The fatal flaw: **the contract never checks the `calls` it executes correspond to the caller's own funds** — it loops over the caller-supplied `calls[]`, does `calls[i].target.call{value: calls[i].amount}(calls[i].data)`, then sweeps whatever of `info.token` ended up on the aggregator back to `info.to`. That makes the aggregator a generic **arbitrary-call executor with operator privilege on every token that ever approved it**; many users had set `type(uint256).max` allowances.

Attack (Ethereum mainnet, block **19,393,360**, **Mar 7, 2024**, tx `0xdd0636e2598f4d7b74f364fedb38f334365fd956747a04a6dd597444af0bc1c0`; attacker EOA `0x2ad8aed847e8d4d3da52aabb7d0f5c25729d10df`; VRA holder e.g. `0x12fe4bC7D0B969055F763C5587F2ED0cA1b33…`):
1. crafts one call: `VRA.transferFrom(tokenHolder, TradeAggregator, tokenHolder.balanceOf)`;
2. the aggregator — as `msg.sender`, with infinite allowance — pulls all **83,222.657 VRA** onto itself and forwards to `info.to` (the attacker);
3. no flash loan, no price manipulation, no reentrancy; across the call set ~30 other tokens drained too, **~$2.1M** total.

**Loss: ~$2.1M (PoC +83,222.657 VRA).** Bug class: **missing input validation / arbitrary external call execution — the aggregator trusts caller-supplied `calls[].target` and `calls[].data` verbatim**.

| Field | Value |
|---|---|
| Date | Mar 7, 2024 (block **19,393,360**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `TradeAggregator` proxy `0xd3f64BAa732061F8B3626ee44bab354f854877AC` (v0.8.2) |
| Victim | VRA holders with max allowance to aggregator |
| Attacker | EOA `0x2ad8aed8…10df` |
| Attack tx | `0xdd0636e2598f4d7b74f364fedb38f334365fd956747a04a6dd597444af0bc1c0` |
| Loss | **+83,222.657 VRA** |
| Bug class | Arbitrary-call `calls[]` in `swap` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UnizenIO2_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UnizenIO2_exp" (rewrite)

`swap` executes `VRA.transferFrom(holder, aggregator, balance)` with infinite allowance → sweep to `info.to`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-UnizenIO2_exp` forks Ethereum at block **19,393,360**:

- PoC: **+83,222.657 VRA** (tx `0xdd0636e2…c1c0`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/input-validation/missing`.
