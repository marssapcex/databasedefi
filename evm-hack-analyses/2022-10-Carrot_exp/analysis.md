# 2022-10 — Carrot token: `transReward(bytes)` is an unprotected arbitrary call into the Pool, making the attacker Pool owner → `_isExcludedFromFee[attacker] = true` → `transferFrom` returns before the allowance check and moves a victim's 310,344.74 CARROT

**Incident summary:** The **Carrot** token (`token` / `cFF086EaD392CcB39C49eCda8C974ad5238452aC`, Solidity v0.8.6, optimizer **off**, total supply 1,000,000 CARROT) ships two fatally composed bugs:
1. **an unprotected arbitrary-call primitive** — `transReward(bytes data)` is `public` with **no access control** and forwards `data` verbatim to the configured `pool` contract via `pool.functionCall(data)`;
2. **a self-granting fee-exemption that skips the allowance check** — inside `transferFrom`, the pre-hook `_beforeTransfer` marks the caller `_isExcludedFromFee` **iff that caller is the current `owner()` of the Pool** and a one-shot `counter` is still 0. When `_isExcludedFromFee[msg.sender]` is true, `transferFrom` performs the transfer **and returns early — skipping the `_allowances[...].sub(amount, …)` line entirely**, so a fee-exempt caller can move *anyone's* tokens with no approval.

The Pool (`0x6863b549bf730863157318df4496eD111aDFA64f`) is an external `Ownable`-style contract whose ownership can be transferred via selector `0xbf699b4b`. On **10 October 2022** (BSC block **22,055,611**, 12:53:41 UTC, tx `0xa624660c29ee97f3f4ebd36232d8199e7c97533c9db711fa4027994aa11e01b9`) attacker EOA `0xd11a93a8db5f8d3fb03b88b4b24c3ed01b8a411c` (contract `0x5575406ef6b15eec1986c412b9fbe144522c45ae`):
1. calls **`transReward(abi.encodeWithSelector(0xbf699b4b, attacker))`** → the Carrot token calls the Pool and **makes the attacker the Pool's owner** (storage slot 5 flips from the legit owner to the attacker);
2. calls **`transferFrom(victim 0x00B433800970286CF08F34C96cf07f35412F1161, attacker, 310,344.74 CARROT)`** — `_beforeTransfer` sees `Pool.owner() == attacker`, sets `_isExcludedFromFee[attacker] = true`, `counter → 1`; `transferFrom` takes the excluded branch and moves the victim's tokens with **zero allowance**;
3. dumps the stolen CARROT into the **Carrot/BUSD-T PancakeSwap pair** `0xF34c9a6AaAc94022f96D4589B73d498491f817FA`, walking away with **31,318.18 BUSD-T**.

**Loss: ~$31,318 (31,318.18 BUSD-T drained from the pair).** Bug class: **arbitrary external call (access-control bypass) → fee-exemption flag abuse → allowance-check bypass on `transferFrom`**.

| Field | Value |
|---|---|
| Date | 2022-10-10 12:53:41 UTC (block **22,055,611**) |
| Chain / block | BSC |
| Vulnerable contract | `token` (Carrot) `0xcFF086EaD392CcB39C49eCda8C974ad5238452aC` (v0.8.6, optimizer off) — `transReward()` arbitrary call; `_beforeTransfer` fee-exempt bypass |
| Victim pool | Carrot/BUSD-T pair `0xF34c9a6AaAc94022f96D4589B73d498491f817FA` |
| "Reward" Pool (call target) | `0x6863b549bf730863157318df4496eD111aDFA64f` |
| Victim holder | `0x00B433800970286CF08F34C96cf07f35412F1161` (310,344.74 CARROT) |
| Attacker | EOA `0xd11a93a8db5f8d3fb03b88b4b24c3ed01b8a411c`; contract `0x5575406ef6b15eec1986c412b9fbe144522c45ae` |
| Attack tx | `0xa624660c29ee97f3f4ebd36232d8199e7c97533c9db711fa4027994aa11e01b9` |
| Loss | **~$31,318** — 31,318.18 BUSD-T drained |
| Bug class | Arbitrary external call → fee-exemption flag abuse → allowance-check bypass on `transferFrom` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Carrot_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Carrot_exp" (rewrite)

`token` (Carrot) ships two fatally-composed bugs:

1. **An unprotected arbitrary-call primitive.** `transReward(bytes data)` is `public` with no access control and forwards `data` verbatim to the configured `pool` contract via `pool.functionCall(data)`. Anyone can make the Carrot token call any function on the Pool with any arguments.
2. **A self-granting fee-exemption that bypasses the allowance check.** Inside `transferFrom` the pre-hook `_beforeTransfer` marks the caller as `_isExcludedFromFee` **iff that caller is the current `owner()` of the Pool** and a one-shot `counter` is still 0. When `_isExcludedFromFee[msg.sender]` is true, `transferFrom` performs the transfer **and returns early — skipping the `_allowances[...].sub(amount, …)` line entirely**, so a fee-exempt caller can move anyone's tokens with no approval.

The Pool is an external `Ownable`-style contract. Its owner can be reset through `transReward` by ABI-encoding the Pool's `transferOwnership`-equivalent selector `0xbf699b4b`:

1. call `transReward(abi.encodeWithSelector(0xbf699b4b, attacker))` → the Carrot token calls the Pool and **makes the attacker the Pool's owner** (storage slot 5 flip);
2. call `transferFrom(victim, attacker, 310,344.74 CARROT)`: `_beforeTransfer` sees `Pool.owner() == attacker`, sets `_isExcludedFromFee[attacker] = true`; `transferFrom` takes the excluded branch and moves the victim's tokens **with zero allowance**;
3. dump the stolen CARROT into the Carrot/BUSD-T pair, walking away with **31,318.18 BUSD-T**.

**Background.** `token` is a typical BSC "reflection / auto-LP" meme token with a ~6.5% buy/sell tax split into burn, liquidity, marketing and a multi-level invite reward; total supply is fixed at 1,000,000 CARROT. Two pieces of machinery matter: the base `ERC20` **`_isExcludedFromFee`** map (distinct from the token-level `_isExcludedFromFees` used by tax logic) is written only by `_beforeTransfer` and read only inside base `transferFrom`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-Carrot_exp` forks BSC at block **22,055,611**:

- PoC: `transReward(0xbf699b4b…attacker)` takes Pool `0x6863…a64f` ownership; `transferFrom(0x00B4…1161, attacker, 310,344.74 CARROT)` with zero allowance; dump into pair `0xF34c…f7FA` for **31,318.18 BUSD-T** (tx `0xa624660c…01b9`).
- Registry notes: Solidity v0.8.6 optimizer off; bug class "arbitrary external call (access-control bypass) → fee-exemption flag abuse → allowance-check bypass on `transferFrom`".
