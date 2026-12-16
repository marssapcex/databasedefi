# 2022-03 — Paraluni MasterChef: `depositByAddLiquidity` doesn't check the tokens match the pool, so a malicious token re-enters and double-counts 155,935 LP

**Incident summary:** **Paraluni** is a BSC yield-farm protocol. Its **`MasterChef.depositByAddLiquidity(_pid, _tokens, _amounts)`** accepts the two token addresses to add liquidity with, but **does not check** that the `_tokens` array matches the LP token's pair for the specified `_pid` — nor does it have a **reentrancy guard**. On **13 March 2022** an attacker flash-loaned **156,984 USDT + 157,210 WBNB**, used ParaRouter `addLiquidity` to get **155,935 LP_USDT_BUSD** (USDT-BUSD LP), and then called `depositByAddLiquidity` with `_pid` 18 and `_tokens = [UGT, UBT]` — a pair of tokens the attacker controlled — passing **1 UGT + 1 UBT**. Inside, `depositByAddLiquidityInternal` → `addLiquidityInternal` records the contract's LP balance as **`vars.oldBalance`**, calls ParaRouter `addLiquidity` (which calls the attacker's malicious **UBT `transferFrom`**), and then re-reads the balance as **`vars.newBalance`**; the deposit amount is `newBalance − oldBalance`, and `_deposit(_pid, liquidity, _user)` is called. The malicious token's `transferFrom` **re-enters `MasterChef.deposit`** to deposit the **155,935 LP_USDT_BUSD** into UBT's balance before `oldBalance` is updated — so both the UBT token contract and the attack contract end up credited with **155,935 LP tokens** (the reentrancy double-counts the deposit). The attacker then called `UBT.withdrawAsset` to pull the LP from MasterChef to UBT, then to the attacker contract, and withdrew 155,935 LP_USDT_BUSD from MasterChef, removed liquidity for **312,399 USDT + 312,848 BUSD**, repaid the flash loan (157,457 USDT + 157,683 BUSD), and kept a profit of **154,942 USDT + 155,165 BUSD (~$310K)**, with total protocol loss ~**$1.7M** reported. The initial funds came from Tornado Cash; the gains were swapped via PancakeSwap and remained in attacker `0x94bc1d555e63eea23fe7fdbf937ef3f9ac5fcf8f`, monitored by the team. The attack is the **BSC** counterpart of the same-day pattern of "malicious-token reentrancy during add-liquidity" (e.g. Bacon). The registry PoC reproduces the re-entry at BSC block **13,608,182**.

| Field | Value |
|---|---|
| Date | 13 March 2022 (fork block **13,608,182**) |
| Chain / block | BSC |
| Vulnerable contract | Paraluni `MasterChef` (proxy `0x633Fa7…` / `ParaProxy`) — `depositByAddLiquidity` / `depositByAddLiquidityInternal` / `addLiquidityInternal`; `_pid` 18 (USDT-BUSD) |
| Attacker | EOA `0x94bc1d555e63eea23fe7fdbf937ef3f9ac5fcf8f`; malicious tokens UBT/UGT |
| Attack tx | PoC reproduces at block **13,608,182** |
| Loss | **~$1.7M** (USDT + BUSD drained from Paraluni MasterChef pools); PoC profit **154,942 USDT + 155,165 BUSD**; flash loan 156,984 USDT / 157,210 WBNB |
| Bug class | Reentrancy via a malicious deposit token — `depositByAddLiquidity` transfers an attacker-controlled token *into* the pool while adding liquidity, and the token's `transferFrom` callback re-enters MasterChef to deposit again before accounting settles |

## Sources (analysis articles)

1. **SlowMist** — *Paraluni Incident Analysis*, 27 April 2022 — <https://slowmist.medium.com/paraluni-incident-analysis-58be442a4f99>
2. **Coinspect** — *Paraluni* (Learn EVM Attacks case study) — <https://www.coinspect.com/learn-evm-attacks/cases/paraluni/>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own). The originals at the links above are the authoritative text.

---

## 1. SlowMist — "Paraluni Incident Analysis" (rewrite)

The **`depositByAddLiquidity`** function within the MasterChef contract **does not check whether the LP token constructed by the incoming token array parameter `_tokens` corresponds to the specified `_pid` parameter** and is consistent with the LP token (USDT-BUSD LP) in the pool. There is also **no reentrancy restriction** when adding liquidity calculations, leading to reentrancy attacks via malicious contracts.

3. The attacker then **`addLiquidity` on the ParaRouter** contract and minted **155,000 Paraluni LP tokens** on the **UBT** contract.
4. In the MasterChef contract, the attacker calls **`depositByAddLiquidity`** with `_pid` = **18**, providing **1 UBT token and 1 UGT token** to the pool as liquidity. `depositByAddLiquidityInternal` is called inside.
5. `depositByAddingLiquidityInternal` calls `addLiquidityInternal`; `addLiquidityInternal` first obtains the LP token balance in the contract address and records it as **`vars.oldBalance`**. Then it calls `addLiquidity` of the ParaRouter contract and obtains the LP token in the contract address again, recording it as **`vars.newBalance`**. Finally it uses `vars.newBalance − vars.oldBalance` to calculate the number of deposits and calls `_deposit` to deposit LP tokens.
6. The `addLiquidity` of ParaRouter calls the **`transferFrom` function in the UBT token contract created by the attacker** — a malicious contract that calls the **`deposit`** function to transfer the LP token to the UBT contract. Because `vars.oldBalance` was not updated when the contract's `_deposit` ran, **the UBT token contract and the attack contract both accounted 155,000 LP tokens**, causing the reentrancy attack. The Paraluni team reached out to the hacker on-chain after the incident.

---

## 2. Coinspect — "Paraluni" (rewrite)

**Steps:** (1) create a malicious token that spoofs allowances/balances and implements a reentrant call while `transferFrom` is called; (2) send stablecoins to drain to the malicious token contract (here USDT and BUSD); (3) deposit into Paraluni using the malicious token as if it were a regular admitted token.

```solidity
function depositByAddLiquidity(uint256 _pid, address[2] memory _tokens, uint256[2] memory _amounts) external {
    require(_amounts[0] > 0 && _amounts[1] > 0, "!0");
    address[2] memory tokens; uint256[2] memory amounts;
    (tokens[0], amounts[0]) = _doTransferIn(msg.sender, _tokens[0], _amounts[0]);
    (tokens[1], amounts[1]) = _doTransferIn(msg.sender, _tokens[1], _amounts[1]);
    depositByAddLiquidityInternal(msg.sender, _pid, tokens, amounts);
}

function depositByAddLiquidityInternal(address _user, uint256 _pid, address[2] memory _tokens, uint256[2] memory _amounts) internal {
    PoolInfo memory pool = poolInfo[_pid];
    require(address(pool.ticket) == address(0), "T:E");
    uint liquidity = addLiquidityInternal(address(pool.lpToken), _user, _tokens, _amounts);
    _deposit(_pid, liquidity, _user);
}
```

1. The deposit flow **does not ensure the token addresses provided match the addresses of the pools called** (`_pid`).
2. The liquidity and internal balances (`vars`) are **updated after adding liquidity** inside `addLiquidityInternal()`.
3. Because of 1 and 2, the deposit flow could be attacked by **reentrancy**: tokens flow before key variables are updated, and the pools allow malicious tokens. The deposit flow updates **twice** the balance of the attacker contract (malicious token), transferring **double the stablecoins**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-Paraluni_exp` reproduces the re-entry on a BSC fork at block **13,608,182**:

- The attacker flash-loans **156,984 USDT + 157,210 WBNB**, mints **155,935 LP_USDT_BUSD**, and calls `depositByAddLiquidity(_pid=18, [UGT, UBT], [1, 1])`; the malicious **UBT `transferFrom`** re-enters MasterChef and deposits the 155,935 LP into UBT before `oldBalance` updates — both UBT and the attack contract get credited with 155,935 LP; then `UBT.withdrawAsset` moves the LP out and the attacker removes liquidity for **312,399 USDT + 312,848 BUSD**, repays the flash loan (157,457 USDT + 157,683 BUSD) and nets **154,942 USDT + 155,165 BUSD**.
- Registry notes: attacker `0x94bc1d555e63eea23fe7fdbf937ef3f9ac5fcf8f`; initial funds from Tornado Cash; gains swapped via PancakeSwap; public reports put total loss at ~**$1.7M**.
