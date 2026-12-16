# 2023-08 — EarningFarm: `EFVault.withdraw()` pushes native ETH to `receiver` **before** burning shares, and the clamp `if (balanceOf(msg.sender) < shares) shares = balanceOf(msg.sender)` means forwarding all-but-1-wei of the shares during the ETH callback reduces the burn to 1 wei — repeat until the ETHLeverage strategy is empty: +283.9 ETH (~$286K)

**Incident summary:** **`EFVault`** (impl `0x863e572b215fd67c855d973f870266cf827aea5e`, v0.8.3, opt 200; proxy `ENF_ETHLEV` `0x5655c442227371267c165101048E4838a762675d`) is an ERC4626-style ETH vault behind EarningFarm's `Controller` proxy `0xE8688D014194fd5d7acC3c17477fD6db62aDdeE9`, which routes ETH into an `ETHLeverage` sub-strategy (ETH → stETH → Aave leverage). `EFVault.withdraw()` (lines 122-145) calls `Controller.withdraw(assets, receiver)` — forwarding the redeemed **native ETH straight to `receiver`** — and only **afterwards** burns the caller's shares. The `nonReentrant` guard does not help: the callback never re-enters `withdraw()`, it just **moves the shares out of the caller's account** during the ETH push, before the burn reads `balanceOf(msg.sender)`. And the defensive clamp `if (balanceOf(msg.sender) < shares) shares = balanceOf(msg.sender); _burn(msg.sender, shares);` then burns only **1 wei** if the attacker forwards all but 1 wei of its shares to a second contract during the callback.

Attack (Ethereum mainnet, fork block **17,875,885**, **9 August 2023**, tx `0x6e6e556a5685980317cb2afdb628ed4a845b3cbd1c98bdaffd0561cb2c4790fa`; attacker EOA `0xee4b3dd20902fa3539706f25005fa51d3b7bdf1b`, contract `0xfe141c32e36ba7601d128f0c39dedbe0f6abb983`):
1. `withdraw()` → ETH push to attacker → in the callback forward all but 1 wei of the shares (295.76M shares) to the second contract;
2. clamp reduces the burn to **1 wei** — a full position's worth of ETH withdrawn for 1 wei of shares;
3. the second contract immediately withdraws **again**, and the cycle repeats in one flash-loan-funded transaction until the strategy is empty;
4. ≈320.6 ETH `totalAssets` drained, **~283.9 ETH netted** to the attacker (~$286K).

**Loss: ~$286K (~283.9 ETH; ≈320.6 ETH strategy drained).** Bug class: **reentrancy — external ETH push before `_burn`, shares moved away during callback so burn destroys only 1 wei**.

| Field | Value |
|---|---|
| Date | August 9, 2023 (fork block **17,875,885**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `EFVault` impl `0x863e572b215fd67c855d973f870266cf827aea5e` via proxy `0x5655c442227371267c165101048E4838a762675d` (v0.8.3) |
| Victim funds | `Controller` `0xE8688D01…deE9` → `ETHLeverage` sub-strategy |
| Attacker | EOA `0xee4b3dd2…df1b` / contract `0xfe141c32…b983` |
| Attack tx | `0x6e6e556a5685980317cb2afdb628ed4a845b3cbd1c98bdaffd0561cb2c4790fa` |
| Loss | **~283.9 ETH (~$286K)** |
| Bug class | ETH-push-before-burn reentrancy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *EarningFram_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EarningFram_exp" (rewrite)

ETH push → forward shares except 1 wei → burn clamp burns 1 wei → re-withdraw from second contract → drain strategy → **~283.9 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-EarningFram_exp` forks Ethereum at block **17,875,885**:

- PoC: ≈320.6 ETH totalAssets drained; ~283.9 ETH net (tx `0x6e6e556a…90fa`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations`.
