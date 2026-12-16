# 2025-08 — LUXERA (XERA) (BSC): the deployer's wallet left a **dangling infinite XERA approval to Multicall3** (`0xcA11…CA11`) — anyone can `aggregate3` a `XERA.transferFrom(victim, attacker, 27.9M)` as Multicall3, then dump into the pair for 41.03 WBNB

**Incident summary:** LUXERA (XERA, `0x93E99aE6692b07A36E7693f4ae684c266633b67d`, BSC, Solidity v0.8.25, optimizer 200) is a standard OZ-v5 ERC20 with reflection/fee/dividend extensions (1% transfer tax, USDT dividends, AMM-aware fees, trade cooldowns) — its `transferFrom`/`_spendAllowance` are standard (ERC20.sol:154). **The loss was an operational mistake by the XERA deployer:** the owner/supply wallet `0x9a619Ae8995A220E8f3A1Df7478A5c8d2afFc542` (held all 27.9M XERA) had approved the **canonical Multicall3** `0xcA11bde05977b3631167028862bE2a173976CA11` for an **infinite XERA allowance**. Multicall3's `aggregate3(Call3[])` is public and executes arbitrary calls with `msg.sender == Multicall3`, so anyone could craft `XERA.transferFrom(victim, attacker, 27.9M)` through it (secret exposure / dangling approval / missing allowance hygiene).

Attack (BSC, block **58,269,338**, **Aug 2025**, tx `0xed6fd61c1eb2858a1594616ddebaa414ad3b732dcdb26ac7833b46803c5c18db`; attacker EOA `0x00b700b9da0053009cb84400ed1e8fe251002af3` / contract `0x90be00229fe8000000009e007743a485d400c3b7`):
1. uses `Multicall3.aggregate3([XERA.transferFrom(victim, attacker, 27.9M)])` — Multicall3 is the approved spender;
2. points the stolen 27.9M XERA straight into the XERA/WBNB pair `0x231075E4AA60d28681a2d6D4989F8F739BAC15a0` (direct deposit, not a swap);
3. calls `pair.swap(0, 41.0347 WBNB)` — the pair computes input from balances;
4. net **+41.034748173552867045 WBNB (~$17K)**.

**Loss: ~$17K (41.0347 WBNB).** Bug class: **operational error — excessive/dangling token approval to a public arbitrary-call relayer (Multicall3)**.

| Field | Value |
|---|---|
| Date | Aug 2025 (block **58,269,338**) |
| Chain / block | BSC |
| Abused contract | Multicall3 `0xcA11bde05977b3631167028862bE2a173976CA11` (`aggregate3`) |
| Victim | `0x9a619Ae8995A220E8f3A1Df7478A5c8d2afFc542` (27.9M XERA, infinite approval) |
| Token | XERA `0x93E99aE6692b07A36E7693f4ae684c266633b67d` (v0.8.25) |
| Victim pool | XERA/WBNB pair `0x231075E4AA60d28681a2d6D4989F8F739BAC15a0` |
| Attacker | EOA `0x00b700b9…2af3` / contract `0x90be0022…c3b7` |
| Attack tx | `0xed6fd61c1eb2858a1594616ddebaa414ad3b732dcdb26ac7833b46803c5c18db` |
| Loss | **+41.0347 WBNB (~$17K)** |
| Bug class | Dangling Multicall3 approval |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-MulticallWithXera_exp/MulticallWithXera_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "MulticallWithXera_exp" (rewrite)

`aggregate3(XERA.transferFrom(victim, attacker, 27.9M))` → dump to pair → `swap(0, 41.03 WBNB)` → +41.03 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-MulticallWithXera_exp` forks BSC at block **58,269,338**:

- PoC: **+41.034748173552867045 WBNB (~$17K)** (tx `0xed6fd61c…18db`).
- Registry notes: classes `vuln/access-control/secret-exposure · vuln/logic/missing-allowance`.
