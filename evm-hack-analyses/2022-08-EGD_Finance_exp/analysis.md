# 2022-08 — EGD Finance: `claimAllReward()` values staking rewards using `getEGDPrice()` read from the EGD/USDT pair's live balances, so a flash loan that drains the pair makes the reward quota pay out 36,149 USDT of EGD

**Incident summary:** **EGD Finance** is a BSC staking protocol; its logic contract **`EGD_Finance`** `0x93c175439726797DcEe24D08e4ac9164E88e7Aee` (proxy `0x34Bd6Dba456Bc31c2b3393e499fa10bED32a9370`, Solidity v0.8.4, optimizer 200 runs) computes staking-reward payouts from **`getEGDPrice()`**, which reads the **EGD/USDT PancakeSwap pair** (`0xa361433E409Adac1f87CDF133127585F8a93c67d`) balances (`balanceOf`-based spot price). On **7 August 2022** (BlockSec: around 36,044 USDT lost; block **20,245,522**) an attacker (`0xee0221d76504aec40f63ad7e36855eebf5ea5edd`, contract `0xc30808d9373093fbfcec9e026457c6a9dab706a7`) exploited it with a **nested flash loan**:
1. flash-borrowed **2,000 USDT** from the USDT/WBNB pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` and **424,526 USDT** from the EGD/USDT pair itself (callback 1);
2. in the second callback, **manipulated the EGD/USDT pool's liquidity** (draining/altering the pair's EGD/USDT balances) so that **`getEGDPrice()` returned a wrong price**;
3. called **`claimAllReward()`** — `EGD_Finance` read `0xa361-Cake-LP`'s **EGD token balance and USDT balance** and transferred a **large amount of EGD tokens (36,149.42 USDT worth ≈ the entire EGD reserve of the pool)** to the attacker, because **the amount of staking reward is the reward quota factor (staked amount × duration) multiplied by `getEGDPrice()` — when the EGD price is low, the number of EGD tokens paid out grows**;
4. swapped the EGD for USDT on PancakeSwap and repaid the flash loans — profit ≈**$36,044** (36,149.42 USDT).

BlockSec's alert: **"EGD_Finance was attacked (tx `0x50da0b1b…`), and the loss is around 36,044 USDT. This is a typical price manipulation attack."** The DeFiHackLabs POC lesson: "The attacker used a flash loan to alter the liquidity of the EGD/USDT trading pair, resulting in `claimReward()` getting an incorrect price, allowing the attacker to obtain an obscene amount of EGD tokens." Root cause: a **spot-price (`balanceOf`-based) DEX oracle manipulated via flash loan**. The registry PoC (`2022-08-EGD_Finance_exp`, BSC fork block 20,245,522) reproduces the nested flash loan and `claimAllReward()` drain.

| Field | Value |
|---|---|
| Date | 7 August 2022 (block **20,245,522**) |
| Chain / block | BSC |
| Vulnerable contract | `EGD_Finance` logic `0x93c175439726797DcEe24D08e4ac9164E88e7Aee` behind proxy `0x34Bd6Dba456Bc31c2b3393e499fa10bED32a9370` (Solidity v0.8.4, optimizer 200 runs) — `getEGDPrice()` / `claimAllReward()` |
| Victim pool / oracle source | EGD/USDT PancakeSwap pair `0xa361433E409Adac1f87CDF133127585F8a93c67d` |
| Flash sources | USDT/WBNB pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` (2,000 USDT) + the EGD/USDT pair itself (424,526 USDT) |
| Attacker | EOA `0xee0221d76504aec40f63ad7e36855eebf5ea5edd`; contract `0xc30808d9373093fbfcec9e026457c6a9dab706a7` |
| Attack tx | `0x50da0b1b6e34bce59769157df769eb45fa11efc7d0e292900d6b0a86ae66a2b3` |
| Loss | **~$36,044** — attacker walked off with 36,149.42 USDT (≈ the entire EGD pool reserve) |
| Bug class | Spot-price (`balanceOf`-based) DEX oracle manipulated via flash loan |

## Sources (analysis articles)

1. **BlockSec** — alert on EGD_Finance (8 Aug 2022) — <https://x.com/BlockSecTeam/status/1556483435388350464>
2. **DeFiHackLabs Academy — On-Chain Transaction Debugging Lesson 3 (Write Your Own PoC: Price Oracle Manipulation)**, covering EGD Finance — <https://github.com/SunWeb3Sec/DeFiHackLabs/tree/main/academy/onchain_debug/03_write_your_own_poc>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. BlockSec — alert (rewrite)

"DeFi Attack | Our monitoring system reported that **EGD_Finance** was attacked (bscscan.com/tx/`0x50da0b1b6…`), and the loss is around **36,044 USDT**. This is a **typical price manipulation attack**."

---

## 2. DeFiHackLabs Academy — Lesson 3 (rewrite)

**Price Oracle Manipulation.** "Through flash loans, an attacker can drain liquidity, resulting in wrong pricing information in an oracle." Common targets: `GetPrice`, `Swap`, `StakingReward`, `Transfer` (with burn fee), etc. Root cause: protocols using unsafe/compromised oracles, or oracles that did not implement time-weighted average prices.

The EGD walkthrough logs `getEGDPrice()` before the manipulation and the attacker's pending reward (`calculateAll(address(exploit))`), then in the **second flash-loan callback** only calls **`claimAllReward()`** from EGD Finance. Expanding the `claimAllReward()` call stack shows **EGD Finance reads the EGD token balance and USDT balance of `0xa361-Cake-LP`**, then **transfers a large amount of EGD tokens** to the attacker's contract. The amount of **staking reward** is the **reward quota factor** (the amount staked, and the duration of staking) **multiplied by `getEGDPrice()`** — the current EGD token price. **In return this means the EGD staking reward is based on the price of the EGD token: less reward is yielded on a high EGD price, and vice versa.** **Conclusion:** the attacker used a flash loan to **alter the liquidity of the EGD/USDT trading pair**, resulting in `claimReward()` getting an incorrect price, allowing the attacker to obtain an obscene amount of EGD tokens. Finally, the attacker exchanged the EGD using PancakeSwap for USDT, profiting from the attack.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-EGD_Finance_exp` forks BSC at block **20,245,522**:

- The PoC takes **2,000 USDT** from the USDT/WBNB pair `0x16b9a828…0daE` and **424,526 USDT** from the **EGD/USDT pair** `0xa361433E…c67d` via nested flash swaps, skewing the pair's balances; then calls `EGD_Finance` (`0x93c17543…7Aee` via proxy `0x34Bd6Dba…9370`) **`claimAllReward()`** — `getEGDPrice()` (from the skewed pair) makes the reward quota pay out ≈**36,149.42 USDT** of EGD; the attacker sells it on PancakeSwap, repays and keeps **~$36,044**.
- Live: attacker `0xee0221d76504aec40f63ad7e36855eebf5ea5edd`, contract `0xc30808d9373093fbfcec9e026457c6a9dab706a7`, tx `0x50da0b1b6e34bce59769157df769eb45fa11efc7d0e292900d6b0a86ae66a2b3`; BlockSec reported ~36,044 USDT loss.
- Registry notes: `EGD_Finance` Solidity v0.8.4, optimizer 200 runs; bug class "spot-price (`balanceOf`-based) DEX oracle manipulated via flash loan".
