# 2023-06 — MyAi: `MultiSender.batchTokenTransfer` takes an arbitrary `_from` and runs `transferFrom(_from, this, total)` with no `msg.sender == _from` check — spend a victim's standing ≈0.17 MyAi allowance, dump it 100× into a pool holding only ≈0.00319 MyAi against 11.12 WBNB, and take 10.77 WBNB

**Incident summary:** **`MultiSender`** (`0xDb103fd28Ca4B18115F5Ce908baaeed7E0f1f101`, Solidity v0.8.9, optimizer off) is a public, unauthenticated airdrop helper. **`batchTokenTransfer()`** takes an arbitrary `_from` and does `IERC20(token).transferFrom(_from, address(this), totalAmount)` (line 338) — **without ever checking that the caller is `_from`**, relying solely on the ERC20 allowance the token enforces. A victim (`0x003B724f9e1fa7350A7723BB8313ACBDbE7188CB`) had left a standing allowance of ≈0.17 **MyAi** (`CoinToken` `0x40d1E011669c0dc7Dc7c7Fb93E623d6A661Df5Ee`, v0.8.4) to `MultiSender`, and the attacker simply called `batchTokenTransfer` with `_from = victim` and 100 recipient slots all pointing at themselves, draining ≈0.1 MyAi. The profit came from the second ingredient: the **MyAi/WBNB pair `0x390d9078cb06f3cD4a17a39693b489446724a093` was extraordinarily thin and lopsided** — only `3,187,138,689,840,675` wei MyAi (≈0.00319 MyAi) backed `11,119,734,748,534,322,792` wei WBNB (≈11.12 WBNB).

Attack (BSC, block **29,554,344** (forked at −1), ~30 June 2023, tx `0x346f65ac333eb6d69886f5614aaf569a561a53a8d93db4384bd7c0bec15ae9f6`; attacker EOA `0xc47fcc9263b026033a94574ec432514c639a2d12`, contract `0x0d3aafb9ade835456b2595509ac1f58922e465b3`): `batchTokenTransfer` with `_from = victim` → attacker receives the MyAi → dumps it back into the pool in 100 small swaps → **10.77 WBNB**, essentially the entire WBNB side, for the cost of one forgotten approval plus a token of BNB for the helper's fee.

**Loss: ~10.77 WBNB drained from the MyAi/WBNB pair.** Bug class: **missing authorization in a batch helper — anyone can spend a third party's standing ERC20 allowance (`transferFrom(_from, …)` without `msg.sender == _from`)**.

| Field | Value |
|---|---|
| Date | ~2023-06-30 (fork block **29,554,344**) |
| Chain / block | BSC |
| Vulnerable contract | `MultiSender` `0xDb103fd28Ca4B18115F5Ce908baaeed7E0f1f101` (v0.8.9) — `batchTokenTransfer` |
| Token | MyAi `0x40d1E011669c0dc7Dc7c7Fb93E623d6A661Df5Ee` (v0.8.4) |
| Victim approver | `0x003B724f9e1fa7350A7723BB8313ACBDbE7188CB` |
| Victim pool | MyAi/WBNB pair `0x390d9078cb06f3cD4a17a39693b489446724a093` |
| Attacker | EOA `0xc47fcc92…2d12` / contract `0x0d3aafb9…65b3` |
| Attack tx | `0x346f65ac333eb6d69886f5614aaf569a561a53a8d93db4384bd7c0bec15ae9f6` |
| Loss | **+10.77 WBNB** |
| Bug class | Unauthenticated batch `transferFrom` + thin-pool dump |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MyAi_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MyAi_exp" (rewrite)

`batchTokenTransfer` pulls `transferFrom(_from, …)` with no auth. Victim approved ≈0.17 MyAi → attacker takes ≈0.1 MyAi → 100 swaps into a pool with 0.00319 MyAi / 11.12 WBNB → **10.77 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-MyAi_exp` forks BSC at block **29,554,344**:

- PoC: `batchTokenTransfer(_from=victim)` → 0.1 MyAi → dump → **+10.7734 WBNB** (tx `0x346f65ac…e9f6`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-allowance · vuln/oracle/price-manipulation`.
