# 2024-09 — OTSea Staking (ETH): `withdraw()` kills a deposit by setting `rewardReferenceEpoch = 0`, but `claim()` **unconditionally overwrites `rewardReferenceEpoch = currentEpoch`** for every index passed — **with no check the deposit is still alive** — so `claim(indexes)` re-arms an already-withdrawn deposit (its `amount` untouched) and `withdraw(indexes)` pays the same principal again: 46 loops → 43,944,445 OTSea

**Incident summary:** **`OTSeaStaking`** (`0xF2c8e860ca12Cde3F3195423eCf54427A4f30916`, Ethereum, Solidity `=0.8.20`) is a fee/revenue-sharing vault for OTSea (`0x5dA151B95657e788076D04d56234Bd93e409CB09`). Each `stake()` creates `Deposit{ rewardReferenceEpoch, amount }` on `_deposits[msg.sender]` (contracts_token_OTSeaStaking.sol:152-163, `_createDeposit` 357-363); the `OTSeaRevenueDistributor` rolls a `sharePerToken` accumulator each epoch (133-146). `withdraw()` pays the principal and marks the deposit dead by writing `rewardReferenceEpoch = 0` (382), guarded by `rewardReferenceEpoch == 0 ⇒ revert` (381). But **`claim()` — meant only to harvest ETH rewards — unconditionally overwrites `rewardReferenceEpoch = currentEpoch`** (416) for every index passed, **with no check that the deposit is still alive**. So `claim()` **re-arms a dead (already-withdrawn) deposit**: it flips the epoch from 0 back to non-zero while leaving `deposit.amount` intact — the deposit looks brand-new again, and `withdraw()` happily pays out its `amount` a second time.

Attack (Ethereum mainnet, block **20,738,190** (fork = attack block − 1), **Sep 2024**, tx `0x90b4fcf583444d44efb8625e6f253cfcb786d2f4eda7198bdab67a54108cd5f4`; attacker EOA `0x000000003704BC4ffb86000046721f44Ef3DBABe`, contract `0xd11eE5A6a9EbD9327360D7A82e40d2F8C314e985`; PoC pranks position `0x5AeC8469414332d62Bf5058fb91F2f8457e5C5CB`):
1. with a starting OTSea balance of **0**, loops `claim(indexes) → withdraw(indexes)` over its own deposit indexes, each pass paying the same principal again;
2. after **46 loops** has pulled **43,944,445 OTSea** out of a contract holding 43,944,819 — 99.999% of everyone's stake (≈40,917,448 OTSea over-withdraw, ~14× legit entitlement);
3. dumps 6M OTSea → **10.94 ETH** via Uniswap V2; total **~$26K**.

**Loss: ~$26K.** Bug class: **broken accounting / missing reentry-into-state guard — `claim()` resurrects deposits that `withdraw()` already consumed, enabling unlimited re-withdrawal of the same principal**.

| Field | Value |
|---|---|
| Date | Sep 2024 (block **20,738,190**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `OTSeaStaking` `0xF2c8e860ca12Cde3F3195423eCf54427A4f30916` (0.8.20) |
| Victim | Pooled OTSea deposits of honest stakers |
| Token | OTSea `0x5dA151B95657e788076D04d56234Bd93e409CB09` |
| Attacker | EOA `0x00000000…BABe` / contract `0xd11eE5A6…e985` |
| Attack tx | `0x90b4fcf583444d44efb8625e6f253cfcb786d2f4eda7198bdab67a54108cd5f4` |
| Loss | **43,944,445 OTSea (~$26K)** |
| Bug class | `claim` resurrects dead deposits |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OTSeaStaking_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OTSeaStaking_exp" (rewrite)

`claim()` resets `rewardReferenceEpoch` on withdrawn deposits → `withdraw()` pays principal again; 46 loops drain vault.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-OTSeaStaking_exp` forks Ethereum at block **20,738,189**:

- PoC: 46 `claim→withdraw` loops; **43,944,445 OTSea** of 43,944,819; 6M sold → 10.94 ETH (tx `0x90b4fcf5…d5f4`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/reentrancy/single-function`.
