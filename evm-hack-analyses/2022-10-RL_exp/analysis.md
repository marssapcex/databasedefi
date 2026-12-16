# 2022-10 — RL (RealLand) `RLLpIncentive`: `distributeAirdrop(user)` pays from the live `lpToken.balanceOf(user)` with no snapshot or escrow — the same 26,551.85 LP is handed to 100 fresh helper contracts and claimed 100× (≈905,000 RL → 9,078.61 USDT)

**Incident summary:** **`RLLpIncentive`** (`0x335ddcE3f07b0bdaFc03F56c1b30D3b269366666`, Solidity v0.8.4, optimizer off) is the liquidity-mining distributor for the **RL** ("RealLand", `0x4bBfae575Dd47BCFD5770AB4bC54Eb83DB088888`) token: it rewards holders of the **RL/USDT PancakeSwap LP** (`0xD9578d4009D9CC284B32D19fE58FfE5113c04A5e`) with RL emissions at a fixed rate (`LP_MINT_PER_DAY = 5000 RL/day`). **`distributeAirdrop(user)`** pays a user a reward proportional to **`lpToken.balanceOf(user)` read live at call time** — there is no staking, no lock, no snapshot, and the function is **permissionless** (anyone may call it for any address). The reward owed is `(globalIndex − userIndex) × lpBalance`, and the global index grows continuously with time.

The attack (BSC, block **21,794,289**, forked and warped +1 day to 2022-10-02; EOA `0x08e08f4b701d33c253ad846868424c1f3c9a4db3`, contract `0x5EfD021Ab403B5b6bBD30fd2E3C26f83f03163d4`; tx `0xe15d261403612571edf8ea8be78458b88989cf1877f0b51af9159a76b74cb466`):
1. **flash-borrow 450,000 USDT** from DODO DPP `0xD7B7218D778338Ea05f5Ecce82f86D365E25dBCE`;
2. buy RL and `addLiquidity`, minting **26,551.85 LP** of the RL/USDT pair;
3. **CREATE2-deploy 100 fresh helper contracts**, each registering a fresh `userIndex` (= 0/current index) and holding zero LP at registration;
4. hand the **same 26,551.85 LP** to helper #1, call **`distributeAirdrop(helper1)`** → it collects **9,135.93 RL**, then sends the LP back; pass that *same* LP to helper #2, claim again, … repeat for all 100 helpers;
5. the single LP position is counted **100 times**, draining **~905,000 RL** out of the incentive contract (7,860,007 RL → ~6,955,000 RL);
6. `removeLiquidity`, dump the harvested RL into the pool for USDT, repay the 450,000 USDT flash loan, and keep **9,078.61 USDT**.

The vulnerability: the reward formula trusts a *balance that can be moved between callers within a single transaction*. The LP position was never escrowed, so the same liquidity earns the "per-holder" airdrop as many times as there are distinct caller addresses. **Loss: 9,078.61 USDT net profit to the attacker (flash-loan funded); ~905,000 RL reward tokens drained from the incentive contract.** Bug class: **reward accounting computed from instantaneous LP `balanceOf` with no snapshot/lock — a single LP position is re-counted for unlimited fresh claimants**.

| Field | Value |
|---|---|
| Date | ~Oct 1–2, 2022 (block **21,794,289**, warped +1 day to 2022-10-02) |
| Chain / block | BSC |
| Vulnerable contract | `RLLpIncentive` `0x335ddcE3f07b0bdaFc03F56c1b30D3b269366666` (v0.8.4, optimizer off) |
| Reward token | `RL` (RealLand) `0x4bBfae575Dd47BCFD5770AB4bC54Eb83DB088888` |
| Victim pool / LP token | RL/USDT PancakePair `0xD9578d4009D9CC284B32D19fE58FfE5113c04A5e` |
| Flash-loan source | DODO DPP `0xD7B7218D778338Ea05f5Ecce82f86D365E25dBCE` (450,000 USDT) |
| Attacker | EOA `0x08e08f4b701d33c253ad846868424c1f3c9a4db3`; contract `0x5EfD021Ab403B5b6bBD30fd2E3C26f83f03163d4` |
| Attack tx | `0xe15d261403612571edf8ea8be78458b88989cf1877f0b51af9159a76b74cb466` |
| Loss | **9,078.61 USDT** net profit; **~905,000 RL** drained |
| Bug class | Reward accounting from instantaneous LP `balanceOf`, no snapshot/lock |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RL_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RL_exp" (rewrite)

`RLLpIncentive.distributeAirdrop(user)` pays an LP user a reward proportional to **`lpToken.balanceOf(user)` read live at call time**. There is no staking, no lock, no snapshot, and the function is permissionless — anyone may call `distributeAirdrop` for any address. The reward owed is `(globalIndex − userIndex) × lpBalance`, and the global index grows continuously with time.

1. Flash-borrow **450,000 USDT** from DODO.
2. Buy RL and `addLiquidity`, minting **26,551.85 LP** of the RL/USDT pair.
3. **CREATE2-deploy 100 fresh helper contracts**, each registering a fresh `userIndex`.
4. Hand the same 26,551.85 LP to helper #1, call `distributeAirdrop(helper1)` → **9,135.93 RL**; pass the LP to helper #2, claim again… for all 100 helpers.
5. The single LP position is counted **100 times**, draining **~905,000 RL** (7,860,007 RL → ~6,955,000 RL).
6. `removeLiquidity`, dump the RL for USDT, repay the loan and keep **9,078.61 USDT**.

The vulnerability is that the reward formula trusts a balance that can be moved between callers within a single transaction: the LP position was never escrowed by the incentive contract.

**Background.** `RLLpIncentive` is a liquidity-mining distributor for the RL token with a fixed emission rate (`LP_MINT_PER_DAY = 5000 RL/day`) using a classic global-index accounting pattern.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-RL_exp` forks BSC at block **21,794,289** (warped to 2022-10-02):

- PoC: DODO DPP 450,000 USDT flash loan → mint 26,551.85 LP → 100 CREATE2 helpers each calling `distributeAirdrop` with the same LP (9,135.93 RL per helper) → ~905,000 RL drained → sell → repay → **9,078.61 USDT** (tx `0xe15d2614…b466`).
- Registry notes: RLLpIncentive v0.8.4 optimizer off; bug class "reward accounting computed from instantaneous LP `balanceOf` with no snapshot/lock".
