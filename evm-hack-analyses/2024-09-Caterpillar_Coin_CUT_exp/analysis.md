# 2024-09 — Caterpillar Coin (BSC): on LP removal the token's "value preservation" asks the helper how much is preserved — if `leftAmount > amount`, it does `_balances[recipient] = _balances[recipient].add(leftAmount - amount)` (**mints CUT out of thin air**, ~4.5× what was removed) — add-LP/remove-LP/sell looped 10×, one CREATE2 helper per round: +1,260,378 BUSD

**Incident summary:** **CUT** (`0x7057F3b0F4D0649B428F0D8378A8a0E7D21d36a7`, verified as `BEP20USDT`, BSC, Solidity v0.8.26, optimizer 200) is a "DeFi marketing token" overloading `_transfer` with additive behaviors dispatched by an **unverified** helper `0x7b2E7CB…::actionTransferDeal` (five branches by `actFlag`: 1 add liquidity, 2 remove liquidity, 3 buy, …; Main.sol:217-285, 304-313). On an LP removal (`pair.burn()` classifies `actFlag == 2`), **`actDealLPRemoveBehavior`** (Main.sol:187-215) asks `IActCheckContract(_transferFunDealTypeContractAddress).valuePreservationByRemoveLP(recipient, amount)` for `leftAmount`, then: if `leftAmount <= amount`, `_transferOrigin(recipient, _deadHoleAddress, amount - leftAmount)`; **else `_balances[recipient] = _balances[recipient].add(leftAmount - amount)`** — a direct **mint** to the remover's balance with no transfer in and no burn. In the attack `valuePreservationByRemoveLP` returns **~4.5× the CUT actually removed** (e.g. 275,165 ⟵ from 60,652 in round one), so the token inflates the attacker's balance, who then sells the minted CUT back into the very pool just exited.

Attack (BSC, block **42,131,696** (fork), **Sep 10, 2024**, tx `0x2c123d08ca3d50c4b875c0b5de1b5c85d0bf9979dffbf87c48526e3a67396827`, also `0xce6e47…`, `0x6262c0…`; attacker EOA `0x5766d1F03378f50c7c981c014Ed5e5A8124f38A4`, contracts `0x87EFb39a716860eCd2324A944Cb40EC5128e56Dd`, `0xD9ad954Bea4ad65578904CEFE6Ee2A6EB13879dB`, +10 ephemeral `Attack` helpers via CREATE2):
1. flash-loans liquidity, then repeats **add-LP → remove-LP → sell** 10 times (fresh CREATE2 `Attack` helper each round);
2. each removal mints extra CUT (`leftAmount − amount`) and each sell converts it to BUSD from the **BUSD/CUT pair `0x83681F67069A154815a0c6C2C97e2dAca6eD3249`** (reserve 1,454,183.77 BUSD);
3. net **+1,260,378.06 BUSD (~$1.26M)**; campaign ~$1.4M across all attack txs.

**Loss: ~$1.26M.** Bug class: **token-mints-tokens on LP removal — "price/value preservation" mechanism inflates the remover's balance beyond what the pool actually holds**.

| Field | Value |
|---|---|
| Date | Sep 10, 2024 (fork block **42,131,696**) |
| Chain / block | BSC |
| Vulnerable contract | CUT / `BEP20USDT` `0x7057F3b0F4D0649B428F0D8378A8a0E7D21d36a7` (v0.8.26) |
| Victim pool | BUSD/CUT pair `0x83681F67069A154815a0c6C2C97e2dAca6eD3249` |
| Attacker | EOA `0x5766d1F0…38A4` / contracts `0x87EFb39a…56Dd`, `0xD9ad954B…79dB` |
| Attack tx | `0x2c123d08ca3d50c4b875c0b5de1b5c85d0bf9979dffbf87c48526e3a67396827` |
| Loss | **+1,260,378.06 BUSD** |
| Bug class | Free mint on LP removal |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Caterpillar_Coin_CUT_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Caterpillar_Coin_CUT_exp" (rewrite)

Remove-LP value preservation returns ~4.5× removed → `_balances += leftAmount − amount` mint → sell CUT into BUSD pool × 10 rounds.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-Caterpillar_Coin_CUT_exp` forks BSC at block **42,131,696**:

- PoC: 10 rounds, ~4.5× mint factor; net **+1,260,378.06 BUSD** (tx `0x2c123d08…6827`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/arithmetic/rounding`.
