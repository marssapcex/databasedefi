# 2024-06 — SteamSwap / MineSTM (BSC, 2nd event): `sell(amount)` burns the **protocol's own LP** (`removeLiquidity(..., msg.sender, ...)` with `0/0` minimums) at `lpAmount = amount · totalSupply / (2·r1)` from the **live, manipulable** reserve — a first crash of `r1` lets a small STM input redeem essentially the entire LP position: 91,514.91 BUSD

**Incident summary:** **`MineSTM`** (`0xb7D0A1aDaFA3e9e8D8e244C20B6277Bee17a09b6`, BSC, Solidity v0.8.19, optimizer 800) is the staking/mining core of **SteamSwap**: users deposit USDT via `lpMint()`, the contract converts it into BUSD/STM liquidity in the pair `0x2E45AEf311706e12D48552d0DaA8D9b8fb764B1C` (STM/EVE `0xBd0DF7D2383B1aC64afeAfdd298E640EfD9864e0`; SteamSwap router `0x0ff0eBC65deEe10ba34fd81AfB6b95527be46702`) and **holds the LP tokens itself** (`to = address(this)`, MineSTM.sol:355-371). To let users exit, `sell(uint256 amount)` (MineSTM.sol:633-638) pulls `amount` STM from the caller, reads `r1` from `inner_pair.getReserves()`, computes **`lpAmount = amount * inner_pair.totalSupply() / (2 * r1)`** and calls `removeLiquidity(usdt, stm, lpAmount, 0, 0, msg.sender, block.timestamp)`. Two fatal flaws: (1) **the LP burned belongs to the protocol, not the caller** — no per-user LP ledger, no ownership check, proceeds handed to **`msg.sender`**; (2) **the amount burned is priced off the live manipulable reserve `r1`** — crashing `r1` makes each STM redeem a far larger slice of the protocol's LP. (`updateAllowance()` is a public unauthenticated helper that approves the router to spend the LP.)

Attack (BSC, block **39,381,373**, **June 2024**, tx `0x40f3bdd0a3a8d0476ae6aa2875dc2ec60b80812e2a394b67a88260df57c65522`; attacker EOA `0xb2d546547168f61debf0a780210b5591e4dd39a8`, contract `0xa4fd1beac3b5fb78a8ec074338152100b87437a9`):
1. swaps a large amount of BUSD into the pair to **crash the STM reserve `r1`**;
2. calls `sell(amount)` — the tiny `r1` inflates `lpAmount`, so a relatively small STM input burns essentially the entire protocol LP position, and the redeemed BUSD + STM go to the attacker;
3. final BUSD balance **91,541.45**, net **+91,514.91 BUSD (~$91.5K)**.

**Loss: ~$91.5K.** Bug class: **broken accounting — protocol redeems LP it owns and sends the proceeds to an arbitrary caller**.

| Field | Value |
|---|---|
| Date | June 2024 (block **39,381,373**) |
| Chain / block | BSC |
| Vulnerable contract | `MineSTM` `0xb7D0A1aDaFA3e9e8D8e244C20B6277Bee17a09b6` (v0.8.19) |
| Victim pool | SteamSwap BUSD/STM pair `0x2E45AEf311706e12D48552d0DaA8D9b8fb764B1C` |
| Token | STM `0xBd0DF7D2383B1aC64afeAfdd298E640EfD9864e0` |
| Attacker | EOA `0xb2d54654…39a8` / contract `0xa4fd1bea…37a9` |
| Attack tx | `0x40f3bdd0a3a8d0476ae6aa2875dc2ec60b80812e2a394b67a88260df57c65522` |
| Loss | **+91,514.91 BUSD** |
| Bug class | Protocol LP redeemed to caller |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SteamSwap_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SteamSwap_exp" (rewrite)

Crash `r1` → `sell()` burns protocol LP to `msg.sender` → **91,514.91 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-SteamSwap_exp` forks BSC at block **39,381,373**:

- PoC: final BUSD 91,541.45; net **+91,514.91 BUSD** (tx `0x40f3bdd0…5522`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/access-control/missing-auth`.
