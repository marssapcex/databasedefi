# 2024-04 — Chainge Finance `MinterProxyV2`: its public `swap()` makes a fully attacker-controlled `target.functionCall(callData)` with **no allow-list** — point it at a token and pass `transferFrom(victim, attacker, amount)`, and the proxy (the approved spender) executes it; the "did I receive output?" check is defeated by passing the attacker's own contract as `tokenAddr` and `receiveToken`: ~$200K across 12 tokens

**Incident summary:** **`MinterProxyV2`** (`0x80a0D7A6FD2A22982Ce282933b384568E5c852bF`, BSC, Solidity v0.8.17, optimizer 1000 runs) is Chainge Finance's cross-chain bridge "minter/vault" contract. Its **public, permissionless `swap`** (contracts_MinterProxyV2.sol:683-748) is meant to take a user's input token, route it through an aggregator/DEX `target` chosen by the relayer and forward proceeds to a `receiver` — but it makes a **fully attacker-controlled external call** `target.functionCall(callData)` (line 720) where both `target` and `callData` come straight from the caller's arguments with **no allow-list**. Because the long-lived bridge had many users granting it **unlimited ERC20 approvals**, the attacker points `swap()` at a real token contract with `callData = transferFrom(victim, attacker, amount)`: the proxy, which *is* the approved spender, executes `realToken.transferFrom(victim, attacker, amount)`. The "did I actually receive output?" sanity check (`new_balance > old_balance`) is trivially defeated by passing the attacker's **own attack contract as both `tokenAddr` and `receiveToken`**, so the proxy queries `balanceOf` on a contract the attacker controls. (`vaultIn` is `onlyController`, line 756 — not the issue.)

Attack (BSC, block **37,880,387**, **Apr 15, 2024**, tx `0x051276afa96f2a2bd2ac224339793d82f6076f76ffa8d1b9e6febd49a4ec11b2` (one of three); attacker EOA `0x6eec0F4c017AfE3dfADF32B51339C37e9Fd59dfb`, contract `0x791C6542bC52efe4f20DF0eE672b88579Ae3fd9A`; victim approver `0x8A4AA176007196D48d39C89402d3753c39AE64c1`):
1. calls `swap` with `target = token`, `callData = transferFrom(victim, attacker, amount)` for each token;
2. loops over **12 tokens** the victim had approved (USDT, SOL, AVAX, BabyDoge, FLOKI, ATOM, TLOS, IOTX, 1INCH, LINK, BTCB, ETH), draining each;
3. combined loss **~$200K** from a single approving user.

**Loss: ~$200K.** Bug class: **arbitrary external call with attacker-controlled target + calldata (`CALL` injection), abusing the proxy's standing token allowances**.

| Field | Value |
|---|---|
| Date | Apr 15, 2024 (block **37,880,387**) |
| Chain / block | BSC |
| Vulnerable contract | `MinterProxyV2` `0x80a0D7A6FD2A22982Ce282933b384568E5c852bF` (v0.8.17, 1000 runs) |
| Victim approver | `0x8A4AA176007196D48d39C89402d3753c39AE64c1` |
| Attacker | EOA `0x6eec0F4c…9dfb` / contract `0x791C6542…fd9A` |
| Attack tx | `0x051276afa96f2a2bd2ac224339793d82f6076f76ffa8d1b9e6febd49a4ec11b2` |
| Loss | **~$200K across 12 tokens** |
| Bug class | Arbitrary call in `swap()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ChaingeFinance_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ChaingeFinance_exp" (rewrite)

`swap(token, transferFrom(victim, attacker))` as the approved proxy → 12 tokens drained from one victim.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-ChaingeFinance_exp` forks BSC at block **37,880,387**:

- PoC: 12 approvals drained, ~$200K (tx `0x051276af…11b2`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-validation`.
