# 2023-06 — Unverified staking `0xAC899…`: `claim()` refunds the deposit **twice** — a direct `BUSD.transfer(caller, amount)` **and** an unconsumed ERC-20 allowance of `amount` on the contract's own BUSD — deposit 5,955.466788, claim, then `transferFrom` the same amount again: the contract's entire BUSD balance gone

**Incident summary:** A small BUSD staking/farm contract at **`0xAC899Ef647533E0dE91E269202f1169d7D47Ae92`** (unverified) lets a user `deposit(pid, amount)` and later `claim(pid, amount)`. In the trace, `claim()` returns the staked principal to the caller in **two redundant ways for the same `amount`**: (1) a direct `BUSD.transfer(caller, amount)` — the legitimate refund, **and** (2) it leaves the caller holding an **ERC-20 allowance of `amount`** on the contract's own BUSD balance, which the caller drains with a follow-up `BUSD.transferFrom(vulnContract, caller, amount)`. One deposit of `X` is therefore refunded as `2·X` — paid from the contract's pre-funded **5,955.466788 BUSD** of other users' value.

Attack (BSC, fork at block **29,469,587**, 27 June 2023, tx `0xe1bf84b7a57498c0573361b20b16077cc933e4c47aa0821bcea5b158a60ef505`; DODO `DPPOracle` `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` flash for working capital, fully repaid; attacker `0xab90a897cf6c56c69a4579ead3c900260dfba02d`):
1. flash-loans BUSD;
2. `deposit(0, 5955.466788)` — raises the contract's balance to 2X;
3. `claim(0, 5955.466788)` — receives `X` by transfer **and** an allowance of `X`;
4. `transferFrom(contract → self, 5955.466788)` — pulls the second `X` (the victims' money);
5. repays the flash loan; contract BUSD balance is now **0**. Net theft `X` = **5,955.466788 BUSD**.

**Loss: ~$5,955 (5,955.466788 BUSD).** Bug class: **accounting flaw — a deposit refunded twice (residual ERC20 allowance + direct transfer)**.

| Field | Value |
|---|---|
| Date | June 27, 2023 (fork at block **29,469,587**) |
| Chain / block | BSC |
| Vulnerable contract | Unverified staking `0xAC899Ef647533E0dE91E269202f1169d7D47Ae92` |
| Asset stolen | BUSD `0x55d398326f99059fF775485246999027B3197955` |
| Flash source | DODO `DPPOracle` `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` |
| Attacker | `0xab90a897cf6c56c69a4579ead3c900260dfba02d` |
| Attack tx | `0xe1bf84b7a57498c0573361b20b16077cc933e4c47aa0821bcea5b158a60ef505` |
| Loss | **+5,955.466788 BUSD** |
| Bug class | Double refund via leftover allowance in `claim()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UnverifiedContr_9ad32_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UnverifiedContr_9ad32_exp" (rewrite)

`claim` transfers `amount` and leaves allowance `amount`. Deposit 5,955.466788 via DODO flash → claim → `transferFrom` again → **+5,955.466788 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-UnverifiedContr_9ad32_exp` forks BSC at block **29,469,587**:

- PoC: DODO flash → deposit/claim/transferFrom → **+5,955.466788 BUSD** (tx `0xe1bf84b7…f505`).
- Registry notes: classes `vuln/logic/missing-allowance · vuln/logic/state-update · vuln/logic/incorrect-order-of-operations`.
