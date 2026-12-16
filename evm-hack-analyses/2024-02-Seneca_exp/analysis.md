# 2024-02 — Seneca Protocol `Chamber`: `performOperations` is callable by anyone and its `OPERATION_CALL` action executes an arbitrary `callee.call(callData)` guarded only by a blacklist (bentoBox + self) — call `PT.transferFrom(victim, attacker, balance)` *as the Chamber*, whose unlimited approvals every user granted: sweep 1,385.24 PT from one victim (~$6.4M across users)

**Incident summary:** Seneca's **`Chamber`** (`0x65c210c59B43EB68112b7a4f75C8393C36491F06` master; deployed as master + clones, Solidity v0.8.19, optimizer 1000 runs) is an Abracadabra/Cauldron-style isolated-lending market where users deposit collateral and borrow senUSD. It exposes a generic batch executor **`performOperations(actions, values, datas)`** (contracts_Chamber2.sol:408-485); action `OPERATION_CALL` (`action == 30`) routes into `_call(...)` (370-392), a **fully attacker-controlled low-level call** `(bool success, bytes memory returnData) = callee.call{value: value}(callData); require(success, ...)`. The **only guard** is `require(!blacklisted[callee], "Chamber: can't call")`, and the blacklist contains nothing but `bentoBox` and the contract itself — any other `callee`/`callData` pair is allowed, including `transferFrom(victim, attacker, amount)` on any ERC-20. Since Seneca users had granted the Chamber an **unlimited allowance** so it could pull their collateral, the attacker simply asks the Chamber to call `PendlePrincipalToken.transferFrom(victim, attacker, victimBalance)` *on its own behalf*: the token sees the Chamber as `msg.sender`, the allowance is satisfied. **`performOperations` has no access control** — anyone can call it for any victim.

Attack (Ethereum mainnet, fork **19,325,936**, **Feb 28, 2024**, tx `0x23fcf9d4517f7cc39815b09b0a80c023ab2c8196c826c93b4100f2e26b701286`; attacker EOA `0x94641c01a4937f2c8ef930580cf396142a2942dc`):
1. calls the Chamber (master `0x65c210…`, delegatecalling the live clone `0x45e15d1e…`) with an `OPERATION_CALL` targeting `PendlePrincipalToken` (`0xB05cABCd99cf9a73b19805edefC5f67CA5d1895E`);
2. `transferFrom(victim 0x9CBF099ff424979439dFBa03F00B5961784c06ce, attacker, 1,385.238431763437306795 PT)` succeeds on the victim's prior unlimited approval;
3. PoC drains one victim's **entire** balance; looping over every approved user/token pair yields **~$6.4M** total.

**Loss: ~$6.4M total; PoC +1,385.2384 PT.** Bug class: **arbitrary external call with insufficient target allow-listing → abuse of pre-existing ERC-20 allowances**.

| Field | Value |
|---|---|
| Date | Feb 28, 2024 (fork **19,325,936**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Chamber` `0x65c210c59B43EB68112b7a4f75C8393C36491F06` (v0.8.19, 1000 runs) |
| Victim (PoC) | `0x9CBF099ff424979439dFBa03F00B5961784c06ce` (1,385.24 PT) |
| Stolen token | PendlePrincipalToken `0xB05cABCd99cf9a73b19805edefC5f67CA5d1895E` |
| Attacker | EOA `0x94641c01a4937f2c8ef930580cf396142a2942dc` |
| Attack tx | `0x23fcf9d4517f7cc39815b09b0a80c023ab2c8196c826c93b4100f2e26b701286` |
| Loss | **+1,385.24 PT** (PoC) / **~$6.4M** total |
| Bug class | Arbitrary external call abusing allowances |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Seneca_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Seneca_exp" (rewrite)

`performOperations` → `OPERATION_CALL` → `PT.transferFrom(victim, attacker)` as Chamber → **+1,385.24 PT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-Seneca_exp` forks Ethereum at block **19,325,936**:

- PoC: 1 victim, **1,385.238431763437306795 PT** (= 100% of its balance) (tx `0x23fcf9d4…1286`).
- Registry notes: classes `vuln/dependency/unsafe-external-call`.
