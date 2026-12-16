# 2024-06 — MineSTM (BSC): `sell(amount)` redeems the **protocol's own LP** at `lpAmount = amount * pair.totalSupply() / (2 * r1)` where `r1` is the **live, manipulable** STM reserve, and sends the underlying straight to `msg.sender` with `0/0` minimums — flash 50,000 BUSDT to crash `r1` (193 → 44 wei), call `sell`: 13,852.73 BUSDT

**Incident summary:** **`MineSTM`** (`0xb7D0A1aDaFA3e9e8D8e244C20B6277Bee17a09b6`, BSC, Solidity v0.8.19, optimizer 800) is a referral-tree "mining"/staking contract that accumulates LP in the BUSDT/STM pair (`0x2E45AEf311706e12D48552d0DaA8D9b8fb764B1C`, unverified; STM = `STMERC20` "EVE" `0xBd0DF7D2383B1aC64afeAfdd298E640EfD9864e0`; router clone `0x0ff0eBC65deEe10ba34fd81AfB6b95527be46702`) via `addLiquidity` on every invest. For exits it exposes a public **`sell(uint256 amount)`**: it pulls `amount` STM from the caller, reads `r1` (live STM reserve of `inner_pair`), computes **`lpAmount = amount * inner_pair.totalSupply() / (2 * r1)`** and calls `removeLiquidity(USDT, STM, lpAmount, 0, 0, msg.sender, block.timestamp)` — burning **MineSTM's own LP** and sending the BUSDT + STM straight to `msg.sender` with **0/0 minimums**. The denominator `r1` is **live, manipulable pool state**, so the "share" redeemed can be inflated at will.

Attack (BSC, block **39,383,150**, **June 2024**, tx `0x849ed7f687cc2ebd1f7c4bed0849893e829a74f512b7f4a18aea39a3ef4d83b1`; attacker EOA `0x40a82dfdbf01630ea87a0372cf95fa8636fcad89`, contract `0x88c17622d33b327268924e9f90a9e475a244e3ab`; flash from Pancake V3 BUSDT/USDC pool `0x92b7807bF19b7DDdf89b706143896d05228f3121`):
1. **flash-borrows 50,000 BUSDT** and swaps it into the BUSDT/STM pool, **crashing `r1` from 193 wei → 44 wei** (STM is an ultra-thin, high-unit-value token);
2. calls permissionless **`mineSTM.updateAllowance()`** (makes MineSTM approve the router to spend its LP);
3. calls `sell(amount)` — the tiny `r1` inflates `lpAmount`, so the contract burns far more of MineSTM's own LP than the caller's STM is worth, and the BUSDT goes to the attacker;
4. totals: inflow 113,831.18, outflow 100,005.00; net **+13,852.73 BUSDT (~$13.8K)**.

**Loss: ~$13.8K.** Bug class: **broken accounting — protocol-owned LP redeemed at a caller-manipulable price; missing share/value relationship**.

| Field | Value |
|---|---|
| Date | June 2024 (block **39,383,150**) |
| Chain / block | BSC |
| Vulnerable contract | `MineSTM` `0xb7D0A1aDaFA3e9e8D8e244C20B6277Bee17a09b6` (v0.8.19) |
| Victim pool | BUSDT/STM pair `0x2E45AEf311706e12D48552d0DaA8D9b8fb764B1C` |
| Token sold | `STMERC20` `0xBd0DF7D2383B1aC64afeAfdd298E640EfD9864e0` |
| Attacker | EOA `0x40a82dfd…ad89` / contract `0x88c17622…e3ab` |
| Attack tx | `0x849ed7f687cc2ebd1f7c4bed0849893e829a74f512b7f4a18aea39a3ef4d83b1` |
| Loss | **+13,852.73 BUSDT** |
| Bug class | Manipulable LP-redemption price |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MineSTM_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MineSTM_exp" (rewrite)

Flash 50K BUSDT crushes `r1` → `sell()` burns inflated share of MineSTM's LP → BUSDT to attacker.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-MineSTM_exp` forks BSC at block **39,383,150**:

- PoC: r1 193 → 44 wei; inflow 113,831.18 / outflow 100,005.00; net **+13,852.73 BUSDT** (tx `0x849ed7f6…83b1`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/access-control/missing-auth`.
