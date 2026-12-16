# 2023-05 — FAPEN (Father Pepe Inu): public `unstake(amount)` has no staking ledger — it only checks `balances[address(this)] >= amount`, then credits the caller and debits the contract; `unstake(balanceOf(contract))` gives away 9,521,992.39 FAPEN of accumulated fees for free: +2.0423 WBNB (~$600)

**Incident summary:** **`FatherPepeInu`** (`0xf3F1aBae8BfeCA054B330C379794A7bf84988228`, Solidity v0.8.9, optimizer off) is a 9-decimal meme ERC-20 with a 1% transfer fee that routes to `address(this)` — so fees pile up in `balances[address(this)]`. It exposes a public **`unstake(uint256 amount)`** that is *supposed* to return previously-staked tokens, but the contract has **no staking ledger at all**. The function's only guard is `require(balances[address(this)] >= amount)`: it checks that the **contract itself** holds at least `amount`, then **credits the caller** with that amount and debits the contract (lines 106-111). No prior deposit, no stake, no authorization required.

Attack (BSC, block **28,637,846**, ~29 May 2023; analysis credit [hexagate](https://twitter.com/hexagate_/status/1663501550600302601); FAPEN/WBNB PancakeSwap-V2 pair `0x1d1043D07B842c97a948E51c50470FDc7A02B9da`, PancakeSwap V2 Router `0x10ED43C718714eb63d5aA57B78B54704E256024E`; PoC harness `ContractTest`): the contract held **9,521,992.386510669 FAPEN** of accumulated fees; the attacker calls `unstake(balanceOf(address(this)))`, pays nothing, dumps the tokens into the FAPEN/WBNB pool through the PancakeSwap router, and receives **2.0423 WBNB** from a zero balance.

**Loss: ~$600 (2.042256597375684021 WBNB).** Bug class: **broken access control/accounting — a public `unstake()` with an inverted balance check mints the *contract's own* token balance to any caller for free**.

| Field | Value |
|---|---|
| Date | ~2023-05-29 (block **28,637,846**) |
| Chain / block | BSC |
| Vulnerable contract | `FatherPepeInu` `0xf3F1aBae8BfeCA054B330C379794A7bf84988228` (v0.8.9, opt off) |
| Victim pool | FAPEN/WBNB pair `0x1d1043D07B842c97a948E51c50470FDc7A02B9da` |
| Router | PancakeSwap V2 `0x10ED43C718714eb63d5aA57B78B54704E256024E` |
| Loss | **2.042256597375684021 WBNB (~$600)** |
| Bug class | Public `unstake()` with no ledger → drains contract fee balance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FAPEN_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (analysis: hexagate)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FAPEN_exp" (rewrite)

`unstake(amount)` only checks the contract's own balance and pays the caller. `unstake(9,521,992.39 FAPEN)` → sell into the pair via PancakeSwap → **+2.0423 WBNB**. No staking state exists to debit.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-FAPEN_exp` forks BSC at block **28,637,846**:

- PoC: `unstake(balanceOf(this))` → sell 9,521,992.39 FAPEN → **+2.0423 BNB (~$600)**.
- Registry notes: v0.8.9 optimizer off; classes `vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/logic/state-update`.
