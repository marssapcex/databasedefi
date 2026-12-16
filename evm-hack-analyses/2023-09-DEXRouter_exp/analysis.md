# 2023-09 — DEXRouter: public `update(address,address,address,address)` rewrites all four privileged config slots, and public `functionCallWithValue(target, data, value)` forwards caller-chosen value out of the router's own balance — set target=attacker and drain: 20 BNB

**Incident summary:** **`DEXRouter`** (`0x1f7cF218B46e613D1BA54CaC11dC1b5368d94fb7`, unverified) caches four privileged addresses in storage (slot 1 project token/pair `0xa025f4e8…ea1d`, slot 2 PancakeSwap V2 Router `0x10ed43c7…024e`, slot 3 packed `busd`/flag, slot 4 project address `0xa2ed9fbd…6be3`). It exposes a public **`update(address,address,address,address)`** that lets anyone rewrite those slots (it calls back `0xe44a73b7(caller)` on the new address to "confirm"; an attacker `fallback` returns true), and a public **`functionCallWithValue(address target, bytes data, uint256 value)`** that performs an arbitrary external call to a caller-chosen target forwarding caller-chosen native value **out of the contract's own balance** — with no access control.

Attack (BSC, fork at block **32,161,325**, September 2023, tx `0xf77c5904da98d3d4a6e651d0846d35545ef5ca0b969132ae81a9c63e1efc2113`; attacker EOA `0x09039e2082a0a815908e68bd52b86f96573768e8`, contract `0x0f41f9146de354e5ac6bb3996e2e319dc8a3bb7f`; @DecurityHQ thread):
1. calls `update(attacker, attacker, attacker, attacker)`;
2. calls `functionCallWithValue(attacker, a(), address(DEXRouter).balance)` → router forwards its **entire 20 BNB** into `attacker.a{value: 20 BNB}`;
3. attacker BNB balance **0 → 20 BNB** (~$4,000 at Sept-2023 BNB price) in a single tx — no swap, flash loan or oracle.

**Loss: 20 BNB (~$4,000).** Bug class: **missing access control on a privileged arbitrary-external-call-with-value primitive**.

| Field | Value |
|---|---|
| Date | September 2023 (fork at block **32,161,325**) |
| Chain / block | BSC |
| Vulnerable contract | `DEXRouter` `0x1f7cF218B46e613D1BA54CaC11dC1b5368d94fb7` (unverified) |
| Victim | the `DEXRouter` contract itself (held 20 BNB) |
| Attacker | EOA `0x09039e20…68e8` / contract `0x0f41f914…bb7f` |
| Attack tx | `0xf77c5904da98d3d4a6e651d0846d35545ef5ca0b969132ae81a9c63e1efc2113` |
| Loss | **20 BNB (~$4,000)** |
| Bug class | Public `functionCallWithValue` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DEXRouter_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (@DecurityHQ)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DEXRouter_exp" (rewrite)

`update(attacker×4)` → `functionCallWithValue(attacker, …, routerBalance)` → **20 BNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-DEXRouter_exp` forks BSC at block **32,161,325**:

- PoC: attacker BNB 0 → **20 BNB** (tx `0xf77c5904…2113`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
