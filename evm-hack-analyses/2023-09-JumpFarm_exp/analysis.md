# 2023-09 — JumpFarm: an OlympusDAO-fork `Staking` where both `stake()` and `unstake()` call permissionless `rebase()`, one epoch per call while `epoch.end <= block.timestamp` — loop `stake → unstake` 40× in one flash-loaned tx so dozens of backlogged epochs mint profit into the contract where the attacker is nearly the only circulating holder: 277,039.69 → 481,470.01 JUMP, +2.406 WETH

**Incident summary:** **`Staking`** (`0x05999eB831ae28Ca920cE645A5164fbdB1D74Fe9`, Solidity v0.8.19, opt 200) is an Olympus/Wonderland v1-style staking contract: you stake JUMP (`0x39d8BCb39DE75218E3C08200D95fde3a479D7a14`, 9 decimals, fee-on-transfer) for `sJUMP` (`sToken` `0xdd28c9d511a77835505d2fBE0c9779ED39733bdE`, a rebasing token where displayed balance = `_gonBalances / _gonsPerFragment`, lines 858-862; rebase raises `_totalSupply` and lowers `_gonsPerFragment`, lines 729-735). Two design facts compose: (1) **both `stake()` and `unstake()` call permissionless `rebase()`** (Staking.sol:332-372); (2) **`rebase()` advances exactly one epoch per call while `epoch.end <= block.timestamp`** (352-353) — when the contract is behind on epochs, a single block has **dozens** queued, and each `stake`/`unstake` burns one off, minting fresh profit and inflating every `sJUMP` holder's balance. `circulatingSupply()` is `_totalSupply − balanceOf(staking)`.

Attack (Ethereum mainnet, block **18,070,346**, ~**6 Sept 2023**, tx `0x6189ad07894507d15c5dff83f547294e72f18561dc5662a8113f7eb932a5b079`; attacker EOA `0x6CE9fa08F139F5e48bc607845E57efE9AA34C9F6`, contract `0x154863eb71De4a34F88Ea57450840eAB1c71abA6`; JUMP/WETH Uni V2 pair `0x20746FdE9Ae1b7BBD3dBaDDaE3c9244A27bD2b06`; 15 WETH flash loan):
1. loops `stake → unstake` **40 times** in one transaction; each cycle fires one or two rebases, growing redeemable JUMP by a few percent;
2. holdings grow **277,039.69 JUMP → 481,470.01 JUMP (≈1.738×)** at zero cost — funded by the treasury minting backlogged epoch rewards into a contract where the attacker is essentially the only "circulating" holder;
3. dumps free-minted JUMP into the thin JUMP/WETH pool, repays 15 WETH flash → **+2.406 WETH (~$2.4K)**.

**Loss: ~$2.4K (2.406 WETH).** Bug class: **same-transaction multi-rebase inflation in OlympusDAO-fork staking (`stake`/`unstake` both call `rebase()`, which can fire repeatedly within one block)**.

| Field | Value |
|---|---|
| Date | ~Sept 6, 2023 (block **18,070,346**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contracts | `Staking` `0x05999eB831ae28Ca920cE645A5164fbdB1D74Fe9`; `sToken` `0xdd28c9d5…3bdE` (v0.8.19, opt 200) |
| Token / victim pool | JUMP `0x39d8BCb3…7a14`; JUMP/WETH pair `0x20746FdE…2b06` |
| Attacker | EOA `0x6CE9fa08…C9F6` / contract `0x154863eb…abA6` |
| Attack tx | `0x6189ad07894507d15c5dff83f547294e72f18561dc5662a8113f7eb932a5b079` |
| Loss | **+2.406 WETH (~$2.4K)** |
| Bug class | Backlogged-epoch rebase inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *JumpFarm_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "JumpFarm_exp" (rewrite)

40× `stake → unstake` fires queued rebases → 277,039.69 → 481,470.01 JUMP → dump → **+2.406 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-JumpFarm_exp` forks Ethereum at block **18,070,346**:

- PoC: 15 WETH flash; holdings ×1.738; **+2.406 WETH** (tx `0x6189ad07…b079`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/access-control/missing-auth`.
