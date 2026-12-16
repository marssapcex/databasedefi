# 2022-10 — Multicall `multicallWithoutCheck()`: a public batching loop with no `onlyOwner` and no profit check executes `USDT.transfer(attacker, 619.748460e6)` from the contract itself

**Incident summary:** A helper **`Multicall`** contract on Polygon PoS — `0x940cE652A51EBadB5dF09d605dBEDA95fDcF697b` (Solidity `v0.8.17+commit.8df45f5f`, optimizer on, 1000 runs) — exposes a public, **unauthenticated** batching entry point, **`multicallWithoutCheck(Call[] calls)`**, that loops over caller-supplied `(target, callData, value)` tuples and forwards each as a raw **`target.call{value: value}(callData)`**. There is **no `onlyOwner` modifier and no profitability check** — the function executes whatever the caller asks, from the contract's own context. The contract even *has* a hardened sibling, **`multicall()`**, which requires `address(this).balance > balBefore` ("No profits") at the end — but that guard lives only on the checked variant; `multicallWithoutCheck` is the unguarded twin, left publicly callable. (The contract's `approveToken`/`withdrawToken`/`withdraw` are all correctly `onlyOwner` — the fatal asymmetry is that `multicallWithoutCheck` can do exactly the same asset movements as a side effect of an arbitrary call.)

Because the contract held **619.748460 USDT** (Polygon PoS USDT, 6 decimals, `0xc2132D05D31c914a87C6611C10748AEb04B58e8F`, proxy impl `0x7FFB3d637014488b63fb9858E279385685AFc1e2`), anyone could pass a single call **`USDT.transfer(attacker, 619.748460e6)`** and the contract dutifully transferred its entire USDT balance to the attacker. The exploit is **one transaction, ~53k gas**, no flash loan, no price manipulation, no timing — just the public function and the standing balance. Registry fork block **34,743,770**; the PoC harness is the standard `0x7FA9385b…1496` test contract.

**Loss: 619.748460 USDT drained from the `Multicall` contract (Polygon PoS USDT).** Bug class: **missing access control + arbitrary external call (`address.call` with attacker-controlled `target`/`callData`)**.

| Field | Value |
|---|---|
| Date | October 2022 (DeFiHackLabs entry `2022-10`; fork block **34,743,770**) |
| Chain / block | Polygon PoS |
| Vulnerable contract | `Multicall` `0x940cE652A51EBadB5dF09d605dBEDA95fDcF697b` (Solidity v0.8.17, optimizer on, 1000 runs) — `multicallWithoutCheck()` |
| Victim asset | USDT (PoS) `0xc2132D05D31c914a87C6611C10748AEb04B58e8F` (proxy; impl `0x7FFB3d637014488b63fb9858E279385685AFc1e2`) |
| Attacker | any EOA / contract — PoC harness `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | Polygon PoS, 2022-10 (fork block 34,743,770) |
| Loss | **619.748460 USDT** |
| Bug class | Missing access control + arbitrary external call (attacker-controlled `target`/`callData`) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MulticallWithoutCheck_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MulticallWithoutCheck_exp" (rewrite)

The `Multicall` contract exposes a public, **unauthenticated** batching entry point, **`multicallWithoutCheck(Call[] calls)`**, that loops over caller-supplied `(target, callData, value)` tuples and forwards each as a raw `target.call{value: value}(callData)`. There is **no `onlyOwner` modifier and no profitability check** — the function executes whatever the caller asks, from the contract's own context. Because the contract held **619.748460 USDT**, anyone could pass a single call `USDT.transfer(attacker, 619.748460e6)` and the contract dutifully transferred its entire USDT balance. The exploit is one transaction, costs ~53k gas, and requires no flash loan, no price manipulation, no timing — just the public function and the contract's standing balance.

**Background.** `Multicall` is a small helper/utility contract — the kind used by an MEV/arbitrage operator to batch several actions into one transaction. It stores a single `owner` set in the constructor and exposes: `multicall(Call[])` (batches calls, then requires the contract's native-coin balance to have increased, `require(address(this).balance > balBefore, "No profits")`); `multicallWithoutCheck(Call[])` (same batching loop **without** the profit assertion); and `approveToken`/`withdrawToken`/`withdraw`, all correctly `onlyOwner`. The fatal asymmetry: the three asset-management functions are `onlyOwner`, but `multicallWithoutCheck` — which can perform exactly the same asset movements as a side effect of an arbitrary call — is left wide open.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-MulticallWithoutCheck_exp` forks Polygon PoS at block **34,743,770**:

- PoC: call `multicallWithoutCheck([{target: USDT, callData: transfer(attacker, 619.748460e6), value: 0}])` on `0x940cE652…697b` → **619.748460 USDT** moved to the caller in one tx (~53k gas).
- Registry notes: Solidity v0.8.17, optimizer on, 1000 runs; bug class "missing access control + arbitrary external call".
