# 2024-08 — iVestDAO (BSC): reflection token's `_transfer` double-spends when `to == address(0)` — `__MakeDonation(from, amount, 3)` burns `amount`, then control falls through to `_tokenTransfer` and moves the **same amount again** — make the **pair's `skim(to)`** send to zero: 338.28 WBNB (~$190K)

**Incident summary:** **`iVESTDAO`** (`0x786fCF76dC44B29845f284B81f5680b6c47302c6`, BSC, Solidity v0.8.26, optimizer 20) is an RFI-style reflection token (4 decimals, 1e9 max supply, `_burnFee` 1%, `_whaleDonationFee` 3%) with a "donations & karma" layer. Inside `_transfer` (iVESTDAO.sol:1445-1532): if `to == address(0)`, `__MakeDonation(from, amount, 3)` — **(A) burns the FULL `amount` from `from`** — and then the code falls through to `_tokenTransfer(from, to, amount, takeFee)` — **(B) moves the same `amount` AGAIN**. A single "send X to the zero address" therefore removes **2·X** from the sender. The attacker turns the victim pair into "the sender" by abusing PancakeSwap V2's **`skim(to)`** (PancakePair.sol:483-488), which transfers `balanceOf(this) − reserve` of each token to `to`: point `to = address(0)` and skim the excess iVest sitting in the pair as a burn-donation, double-counting the transfer against the pair, then `sync()`/resync to break the `x·y=k` invariant and drain the pool.

Attack (BSC, block **41,289,497**, **Aug 12, 2024**, tx `0x12f27e81e54684146ec50973ea94881c535887c2e2f30911b3402a55d67d121d`; credit @AnciliaInc; flash source PancakeSwap V3 WBNB pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`; victim pair iVest/WBNB `0x2607118D363789f841d952f02e359BFa483955f9`):
1. flash-borrows WBNB; pushes extra iVest into the pair and calls **`skim(address(0))`** — the reflection hook double-burns `2·X` from the pair's balance;
2. re-syncs and swaps against the broken invariant to pull WBNB out of the pair;
3. net profit **+338.275089 WBNB (~$190K)**.

**Loss: ~338.28 WBNB (~$190K).** Bug class: **business-logic flaw: reflection-token transfer hook double-spends on a burn-address send, weaponized via `skim()` to break the AMM `x·y=k` invariant**.

| Field | Value |
|---|---|
| Date | Aug 12, 2024 (block **41,289,497**) |
| Chain / block | BSC |
| Vulnerable contract | `iVESTDAO` `0x786fCF76dC44B29845f284B81f5680b6c47302c6` (v0.8.26) |
| Victim pool | iVest/WBNB pair `0x2607118D363789f841d952f02e359BFa483955f9` |
| Flash source | V3 WBNB pool `0x36696169…2050` |
| Attack tx | `0x12f27e81e54684146ec50973ea94881c535887c2e2f30911b3402a55d67d121d` |
| Loss | **338.28 WBNB (~$190K)** |
| Bug class | Double-spend on `to == 0` + `skim()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *IvestDao_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "IvestDao_exp" (rewrite)

`skim(address(0))` → donation path burns `amount`, fallthrough transfers `amount` again → pair accounting broken → drain WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-IvestDao_exp` forks BSC at block **41,289,497**:

- PoC: net **+338.275089 WBNB** (~$190K) (tx `0x12f27e81…121d`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/defi/slippage`.
