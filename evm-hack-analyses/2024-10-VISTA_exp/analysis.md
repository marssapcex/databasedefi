# 2024-10 — Vista Finance (BSC): the token has **both** an ERC-3156 `flashLoan` (mints into `balanceOf`, repays with a **raw unchecked `_burn`**) and a staking lock that checks `balanceOf − sumOfActiveStakes` — incompatible: flash-mint N on top of N fully-staked tokens → `getFreeBalance` reports N → sell it to the fixed-price buyback at 22.86 USDT → `_burn` destroys the locked tokens: +32,720.67 USDT

**Incident summary:** **`VistaFinance`** (VISTA, `0x493361D6164093936c86Dcb35Ad03b4C0D032076`, BSC, Solidity v0.8.18, optimizer 200) is `ERC20 + ERC20Burnable + ERC20Permit + ERC20Votes + ERC20FlashMint + AccessControl` with a bolted-on vesting lock: `transfer`/`transferFrom` revert unless the caller's *free balance* (`balanceOf − sumOfActiveStakes`) covers the amount (VistaFinance.sol:4059-4073); admin-only `stakeTokens(wallet, amount, lockDuration)` records `Stake{amount, releaseTime}` (4075-4081). The two features are mutually incompatible: OZ's `flashLoan` (3541-3563) **mints** the borrowed amount straight into `balanceOf` and at the end **burns** it back with the **raw, unchecked `_burn`** — neither path consults the staking lock. The attacker buys VISTA through the ICO (`VistaFinanceICO` `0x7C98b0cEEaFCf5b5B30871362035f728955b328c`), which **stakes 100%** of it (20 × 5% tranches) so free balance is 0. Then `flashLoan(self, N)` mints N → `balanceOf = 2N` but `stakedAmount` stays N → **`getFreeBalance` reports N**. Inside the callback the attacker sells that phantom free balance to the protocol's fixed-price **buyback contract** `0xf738de9913bc1e21b1a985bb0E39Db75091263b7` at the `vistaForcePlan` price (`0xB9c3401c846f3aC4ccD2BDB1901E41C1dA463E10`, `price()` = 22.86e18) — the lock check passes because it is computed against the inflated balance. The `flashLoan` repayment `_burn(self, N)` then destroys N VISTA out of the attacker's remaining balance — which is now the **originally-staked** tokens. Net: the locked collateral is annihilated by the repayment burn and the attacker walks off with the buyback's USDT.

Attack (BSC, block **43,305,237**, **Oct 21, 2024**, tx `0x84c385aab658d86b64e132e8db0c092756d5a9331a1131bf05f8214d08efba56`; TenArmor/BlockSec reported):
1. buys exactly N VISTA through the ICO (1,497 BUSD, funded by a USDT flash loan that is repaid) → 100% staked, free = 0;
2. `flashLoan(self, N)` → `balanceOf = 2N`, `getFreeBalance` = N;
3. inside the callback sells N to the buyback for 22.86 USDT each (**34,221 USDT**);
4. `flashLoan` `_burn(self, N)` destroys the locked tokens; net **+32,720.67 USDT** at the fork block (~29,000 USDT per TenArmor/BlockSec).

**Loss: ~29,000 USDT (~32,720.67 USDT PoC).** Bug class: **broken staking-lock invariant: ERC-3156 flash-mint inflates `balanceOf`, the lock check is computed against the inflated balance, and the final raw `_burn` destroys the locked tokens**.

| Field | Value |
|---|---|
| Date | Oct 21, 2024 (block **43,305,237**) |
| Chain / block | BSC |
| Vulnerable contract | `VistaFinance` `0x493361D6164093936c86Dcb35Ad03b4C0D032076` (v0.8.18) |
| Victim | Vista buyback contract `0xf738de9913bc1e21b1a985bb0E39Db75091263b7` |
| Price oracle | `vistaForcePlan` `0xB9c3401c846f3aC4ccD2BDB1901E41C1dA463E10` (22.86e18) |
| ICO entry | `VistaFinanceICO` `0x7C98b0cEEaFCf5b5B30871362035f728955b328c` |
| Attack tx | `0x84c385aab658d86b64e132e8db0c092756d5a9331a1131bf05f8214d08efba56` |
| Loss | **+32,720.67 USDT (~29K reported)** |
| Bug class | Flash-mint bypasses stake lock |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *VISTA_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "VISTA_exp" (rewrite)

Stake 100% via ICO → flashLoan inflates balanceOf → sell free balance to buyback → `_burn` eats locked stake.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-VISTA_exp` forks BSC at block **43,305,237**:

- PoC: 1,497 BUSD ICO buy; 34,221 USDT buyback; net **+32,720.67 USDT** (tx `0x84c385aa…ba56`).
- Registry notes: classes `vuln/access-control/broken-logic · vuln/logic/incorrect-state-transition`.
