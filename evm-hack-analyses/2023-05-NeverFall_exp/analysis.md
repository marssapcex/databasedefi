# 2023-05 — NeverFall (NF): `sell(amount)` computes `needLiquidity = amount × pairTotalSupply / balanceNF` from the **live** pool NF reserve — buy NF out of the pool to crash `balanceNF`, then the same sell redeems a far larger share of LP, including other LPs' USDT: +74,250.89 USDT

**Incident summary:** **`NeverFallToken`** (`0x5ABDe8B434133C98c36F4B21476791D95D888bF5`, Solidity v0.8.18, optimizer 200 runs) is a deflationary token that **itself manages the NF/USDT PancakeSwap liquidity**. `buy(amountU)` takes USDT and `addLiquidity`s against a hardcoded `initSupply = 99.9e27` NF; `sell(amount)` removes liquidity and pays the seller back 85% of the recovered USDT. The flaw is in how `sell()` sizes the LP burn: `needLiquidity = amount × pairTotalSupply / balanceNF` — where `balanceNF` is the **live** pool NF reserve, freely manipulable by anyone with a swap. Shrink the pool's NF reserve first, and the same `amount` redeems a much larger fraction of the pool.

Attack (BSC, block **27,863,178** (fork at 27,863,177), ~2 May 2023, tx `0xccf513fa8a8ed762487a0dcfa54aa65c74285de1bc517bd68dbafa2813e4b7cb`; attacker EOA `0x051d6a5f987e4fc53B458eC4f88A104356E6995a`; victim NF/USDT pair `0x97a08A9Fb303b4f6F26C5B3C3002EBd0E6417d2c`; BUSD/USDT pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` flash loan 1.6M USDT):
1. **flash-borrows 1.6M USDT**;
2. **`buy(200K USDT)`** — the contract adds `99.9e27` NF + ~184K USDT of liquidity and hands the attacker ~79.9M NF;
3. **market-buys NF** with 1.4M USDT through the router (recipient = attacker), pulling **181.5M NF** out — crashing the pool's NF reserve;
4. **`sell`s the NF**: with `balanceNF` now tiny, `needLiquidity` is huge and the burn removes a disproportionate share of the pool's LP, paying the attacker **74,250.89 USDT** (net).

**Loss: ~$74,250.89 USDT (≈$74.3K).** Bug class: **broken redemption accounting — `sell()` sizes the LP burn against a manipulable live pool reserve**.

| Field | Value |
|---|---|
| Date | ~2023-05-02 (fork block **27,863,178**) |
| Chain / block | BSC |
| Vulnerable contract | `NeverFallToken` `0x5ABDe8B434133C98c36F4B21476791D95D888bF5` (v0.8.18, opt 200) |
| Victim pool | NF/USDT pair `0x97a08A9Fb303b4f6F26C5B3C3002EBd0E6417d2c` |
| Flash source | BUSD/USDT pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` (1.6M USDT) |
| Attacker EOA | `0x051d6a5f987e4fc53B458eC4f88A104356E6995a` |
| Attack tx | `0xccf513fa8a8ed762487a0dcfa54aa65c74285de1bc517bd68dbafa2813e4b7cb` |
| Loss | **+74,250.89 USDT** |
| Bug class | `sell()` LP burn sized off live pool reserve |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NeverFall_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NeverFall_exp" (rewrite)

`sell()` burns `amount × pairTotalSupply / balanceNF` of LP. Flash 1.6M USDT → `buy(200K)` → buy 181.5M NF out to crash `balanceNF` → `sell()` over-redeems LP → **+74,250.89 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-NeverFall_exp` forks BSC at block **27,863,178**:

- PoC: 1.6M USDT flash → `buy` → drain NF reserve → `sell` → **74,250.89 USDT** (tx `0xccf513fa…b7cb`).
- Registry notes: NeverFallToken v0.8.18 opt 200; classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/slippage · vuln/logic/reward-calculation`.
