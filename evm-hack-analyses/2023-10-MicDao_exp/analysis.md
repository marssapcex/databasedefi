# 2023-10 — MicDao: presale `SwapContract` sells at a **fixed 10 MicDao per 1 BUSDT** while the token burns **45% on every sell into a pair** — corner-buy the pool with 500,000 BUSDT (reserve 177,868 → 6,133, price ~0.10 → ~84), buy 1.6M MicDao for 160,000 BUSDT from the stale presale, dump all 1,771,735 into the expensive pool: +12,260.25 BUSDT

**Incident summary:** **`MicDao`** (`0xf6876f6AB2637774804b85aECC17b434a2B57168`, Solidity v0.8.18, opt off) has a 45% sell-burn: any non-whitelisted transfer **to a registered pair** burns 45% to `address(1)` and delivers only 55% to the pool (MicDao.sol:214-221) — letting an attacker permanently shrink the pool's MicDao reserve and drive its AMM price far above the presale price. The presale **`SwapContract`** (`0x19345233ea7486c1D5d780A19F0e303597E480b5`) hands out a **hard-coded 10 MicDao per 1 BUSDT** regardless of market (2,000 BUSDT → 20,000 MicDao per call) and seeds tiny fresh liquidity after each trade.

Attack (BSC, block **32,711,747**, **18 October 2023**, tx `0x24a2fbb27d433d91372525954f0d7d1af7509547b9ada29cc6c078e732c6d075`; attacker EOA `0xcd03ed98868a6cd78096f116a4b56a5f2c67757d`, contract `0x502b4a51ca7900f391d474268c907b110a277d6f`; MicDao/BUSDT pair `0x928902c2499bd6D123F455b1de93F1A139Ef9B00`; DODO DPPOracle `0x26d0c625…5618` flash):
1. **flash-loans 670,900.96 BUSDT**;
2. **corner-buys** the pool with 500,000 BUSDT: MicDao reserve 177,868 → 6,133, AMM price ~0.10 → **~84 BUSDT**;
3. **buys 1,600,000 MicDao for 160,000 BUSDT** from the SwapContract (80 rounds of `swap(2000 BUSDT)`);
4. **dumps all 1,771,735 MicDao** back into the expensive pool → **672,260.25 BUSDT** out;
5. repays → **+12,260.25 BUSDT (~$12.26K)**.

**Loss: ~$12.26K (12,260.25 BUSDT).** Bug class: **price-oracle/pricing inconsistency — fixed-rate token sale priced independently of the AMM, combined with a deflationary sell-burn letting the attacker pump the pool price**.

| Field | Value |
|---|---|
| Date | October 18, 2023 (block **32,711,747**) |
| Chain / block | BSC |
| Vulnerable contract | `MicDao` `0xf6876f6A…7168` + presale `SwapContract` `0x19345233…480b5` (v0.8.18, opt off) |
| Victim pool | MicDao/BUSDT pair `0x928902c2499bd6D123F455b1de93F1A139Ef9B00` |
| Flash-loan source | DODO DPPOracle `0x26d0c625…5618` |
| Attacker | EOA `0xcd03ed98…757d` / contract `0x502b4a51…7d6f` |
| Attack tx | `0x24a2fbb27d433d91372525954f0d7d1af7509547b9ada29cc6c078e732c6d075` |
| Loss | **+12,260.25 BUSDT** |
| Bug class | Fixed presale rate vs pumped AMM |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MicDao_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MicDao_exp" (rewrite)

Corner-buy pool (price ~84) → buy 1.6M MicDao at fixed 10:1 → dump 1,771,735 → **+12,260.25 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-MicDao_exp` forks BSC at block **32,711,747**:

- PoC: spent 660,000 BUSDT acquiring MicDao; net **+12,260.25** (tx `0x24a2fbb2…d075`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/defi/slippage`.
