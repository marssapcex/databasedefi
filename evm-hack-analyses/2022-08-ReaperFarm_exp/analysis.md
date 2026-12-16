# 2022-08 — Reaper Farm: ERC-4626 `redeem()`/`withdraw()` don't check that `msg.sender` is the share owner or an approved spender, so anyone can burn other users' vault shares and take the underlying

**Incident summary:** **Reaper Farm** (Byte Masons) is a yield aggregator on **Fantom Opera**. Its multi-strategy vaults implement **ERC-4626** — in particular **`ReaperVaultV2`** (e.g. `rfUSDC` `0xcdA5deA176F2dF95082f4daDb96255Bdb2bc7C7D`, Fantom USDC `0x04068DA6C83AFCFA0e13ba15A6696662335D5B75`). The vault's **`redeem(uint256 shares, address receiver, address owner)` / `withdraw(...)`** entry points take an **`owner` parameter and a `receiver`**, but — unlike the EIP-4626 reference implementation — **did not check that `msg.sender` is the `owner` (or an approved spender of the owner's shares)**. On **1–2 August 2022** (fork block **44,045,899**) an attacker (`0x5636e55e4a72299a0f194c001841e2ce75bb527a`, recipient `0x2c177d20b1b1d68cc85d3215904a7bb6629ca954`, contract `0x8162a5e187128565ace634e76fdd083cb04d0145`) simply called **`redeem(shares, attacker, victim)`** for other depositors' `owner` addresses: the vault **burned other users' shares and sent the underlying** (USDC / DAI / OATH strategy positions) to the attacker. Because the shares of one depositor can be redeemed by anyone, this is a **broken access control in ERC-4626** ("ERC-4626 `redeem`/`withdraw` missing `msg.sender != owner` allowance check"). The registry's PoC (`2022-08-ReaperFarm_exp`) drains **12,505.610392 USDC** from a single victim's `rfUSDC` position (victim `0x59cb9F088806E511157A6c92B293E5574531022A`; strategy `0xec249B7F643539D1A4B752D8f98C07E194Bcc058` pulls from a yield vault → Scream/Iron-Bank cToken `0x56F8E038…3cA1`). **Across the vaults the loss was ~$1.7M** (SlowMist: **$1,698,423**; unhackedctf notes the exploit was the same on all affected implementations — a DAI vault `0x77dc33dC…a87A` for over $400k among them). Reaper Farm published a recovery plan and began repayments (first round: up to **$20,000** per affected wallet covering 96% of users; 18 Aug 2022), and later a full compensation plan.

| Field | Value |
|---|---|
| Date | 1–2 August 2022 (fork block **44,045,899**) |
| Chain / block | Fantom Opera |
| Vulnerable contract | `ReaperVaultV2` (`rfUSDC`) `0xcdA5deA176F2dF95082f4daDb96255Bdb2bc7C7D` (Fantom) — ERC-4626 `redeem`/`withdraw` missing `msg.sender != owner` allowance check; strategy `0xec249B7F643539D1A4B752D8f98C07E194Bcc058` (impl `0xDD812eE6…4a57`) |
| Underlying asset | USDC `0x04068DA6C83AFCFA0e13ba15A6696662335D5B75` (6 decimals); also DAI vault `0x77dc33dC0278d21398cb9b16CbFf99c1B712a87A` (Fantom DAI `0x8D11eC38a3EB5E956B052f67Da8Bdc9bef8Abf3E`) |
| Victim (PoC) | `0x59cb9F088806E511157A6c92B293E5574531022A` (a Reaper vault depositor) |
| Attacker | trigger EOA `0x5636e55e4a72299a0f194c001841e2ce75bb527a`, recipient `0x2c177d20b1b1d68cc85d3215904a7bb6629ca954`, contract `0x8162a5e187128565ace634e76fdd083cb04d0145` |
| Attack tx | `0xc92…e53c9d5` (per PoC header / FTMScan) |
| Loss | **~$1.7M** across vaults (SlowMist $1,698,423); PoC: **12,505.61 USDC** from one victim |
| Bug class | Broken access control — ERC-4626 `redeem`/`withdraw` missing `msg.sender != owner` allowance check |

## Sources (analysis articles)

1. **unhackedctf** — *unhacked challenge 1: reaper* (vault + post-hack notes) — <https://github.com/unhackedctf/reaper>
2. **SlowMist Hacked database** — *Reaper Farm (2022-08-02)* — <https://hacked.slowmist.io/?c=Fantom>
3. **Reaper Farm (Byte Masons)** — *Multi-Strategy Vault Post-Mortem* and recovery plan, 2–3 August 2022 (docs.google posts linked from @Reaper_Farm)

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. unhackedctf — "reaper" (rewrite)

Reaper Farm is a yield aggregator on **Fantom**. Their **V2 vaults were hacked on 8/2**. There were a number of implementations of the vaults with **damages totalling $1.7mm**, but the exploit was the same on all of them — so let's focus on one, a **DAI vault hacked for over $400k**: vault `0x77dc33dC0278d21398cb9b16CbFf99c1B712a87A`, fantom DAI `0x8D11eC38a3EB5E956B052f67Da8Bdc9bef8Abf3E`. The challenge reproduces the exploit at Fantom block 44,000,000: review the code in `src/` (the code at the time of the hack) and recover > $400k. The repository notes the exploit lives in the multi-strategy vault's **ERC-4626 implementation** — the same function set for all affected implementations.

---

## 2. SlowMist Hacked — "Reaper Farm" (rewrite)

**2022-08-02 — Reaper Farm.** "Reaper Farm's `ReaperVaultV2` contract was maliciously exploited, resulting in **more than $1.6 million** worth of damage. Attackers exploited a vulnerability in the `ReaperVaultV2` contract that could **destroy other users' vault shares and withdraw tokens**, thereby withdrawing large amounts of tokens from multiple vaults." Amount of loss: **$1,698,423**. Attack method: contract vulnerability.

---

## 3. Reaper Farm (Byte Masons) — post-mortem and recovery plan (rewrite)

**2 Aug 2022:** "Unfortunately, a **bug in our multistrategy's ERC-4626 implementation** has been exploited. We were able to recover a portion of funds, and are working on a compensation plan for any affected users." The post-mortem is titled **"Multi-Strategy Vault Post-Mortem"** — "It's the margins where smart contracts get exploited — those tiny percentage points between high confidence and absolute confidence." **3 Aug 2022:** "As promised, here is our recovery plan. We remain dedicated to quickly repaying all affected users in full." **18 Aug 2022:** "The first round of repayments for the 8/1/2022 exploit have been distributed. **Up to $20,000 worth of assets have been repaid to each affected wallet, this fully covers 96% of users.** For larger depositors, we're developing a plan for further repayments."

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-ReaperFarm_exp` forks Fantom at block **44,045,899**:

- The attacker contract `0x8162a5e187128565ace634e76fdd083cb04d0145` calls `ReaperVaultV2` (`rfUSDC` `0xcdA5deA1…7C7D`)'s **`redeem`/`withdraw` naming a victim as `owner`** (victim `0x59cb9F088806E511157A6c92B293E5574531022A`); with the `msg.sender != owner` check missing, the vault burns the victim's shares and sends the underlying **12,505.610392 USDC** to the attacker's receiver `0x2c177d20…a954`, pulled through the strategy `0xec249B7F…C058` (impl `0xDD812eE6…4a57`, → vintage vault `0x7A688CFc…CAEf2` → Scream/Iron-Bank cToken `0x56F8E038…3cA1`).
- Live: the same function bug hit the DAI vault `0x77dc33dC…a87A` ($400k+) and others — **~$1.7M** total (SlowMist $1,698,423); trigger EOA `0x5636e55e…527a`; tx `0xc92…e53c9d5`; repayments started 18 Aug (up to $20,000 per wallet, 96% of users).
- Registry notes: PoC test pragma `^0.8.10`; victim `rfUSDC` contract Solidity 0.8.x; bug class "broken access control — ERC-4626 `redeem`/`withdraw` missing `msg.sender != owner` allowance check".
