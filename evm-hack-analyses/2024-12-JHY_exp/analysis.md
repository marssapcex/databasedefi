# 2024-12 — JHY Token (BSC): on every sell the contract transfers `amount * sellLP / 100` (1%) into the dividend tracker but calls `distributeCAKEDividends(amount.mul(sellLP))` — **the `.div(100)` is missing**, crediting **100×** the JHY actually escrowed — and dividend share is each holder's LP balance re-snapshotted on every swap: flash 25,000 USDT, buy JHY, mint LP, `removeLiquidity` + sell cycles: 11,231.38 USDT

**Incident summary:** **`JHYToken`** (`0x30Bea8Ce5CD1BA592eb13fCCd8973945Dc8555c5`, BSC, Solidity v0.8.26, optimizer disabled; 10B supply OZ-style ERC20) charges a 3% tax on every sell into its Pancake pair (`0x086Ecf61469c741a6f97D80F2F43342af3dBDB9B`): `sellDead = 2` (2% burned to dead), `sellLP = 1` (1% routed to LP dividends; lines 903-904), sent to the dividend tracker `DIVIDEND_JHYLP` (`0x40Cd735D49e43212B5cb0b19773Ec2A648aAA96c`, unverified). The accounting is broken in two reinforcing ways in `JHYToken._transfer` (JHYToken.sol:968-979): (1) **100× over-distribution** — the contract physically transfers `amount * sellLP / 100` (1% of the sell) into the tracker but then tells the tracker `amount * sellLP` (100% of the sell): `super._transfer(from, address(dividendLPTracker), amount.mul(sellLP).div(100)); TokenDividendTracker(dividendLPTracker).distributeCAKEDividends(amount.mul(sellLP));` — the `.div(100)` is missing on the `distributeCAKEDividends` argument, so every sell inflates the claimable dividend pool by **100×** the JHY actually escrowed; (2) **dividend share = your LP-token balance, set on every pool interaction** — both buy and sell legs call `setBalance(holder, pancakePair.balanceOf(holder))` (974), so an attacker can re-snapshot themselves as the dominant LP holder.

Attack (BSC, block **44,857,310** (fork), **December 14, 2024**, tx `0xb6a9055e3ce7f006391760fbbcc4e4bc8df8228dc47a8bb4ff657370ccc49256`; attacker EOA `0x00000000dd0412366388639b1101544fff2dce8d`, contract `0x802a389072c4310cf78a2e654fa50fac8bdc1a55`; flash source PancakeSwap V3 pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`, 25,000 BSC-USD, 0.05% fee):
1. flash-loans **25,000 BSC-USD**, buys JHY (20,000.00), mints LP;
2. performs a sequence of **`removeLiquidity` + sell** cycles — each sell re-snapshots the attacker as the dominant LP holder and credits the inflated dividend;
3. sells 101,964 JHY (~14,391.31) and 130,201 JHY (~17,119.93); repays 25,012.50;
4. net **11,231.38 BSC-USD** (11,204.84 swept; ~$11.2K), starting from 26.54.

**Loss: ~$11.2K (11,231.38 USDT).** Bug class: **broken reward/dividend accounting — distribution credited 100× the deposited amount, combined with LP-balance-driven dividend share**.

| Field | Value |
|---|---|
| Date | December 14, 2024 (block **44,857,310**) |
| Chain / block | BSC |
| Vulnerable token | `JHYToken` `0x30Bea8Ce5CD1BA592eb13fCCd8973945Dc8555c5` (v0.8.26) |
| Dividend tracker | `DIVIDEND_JHYLP` `0x40Cd735D49e43212B5cb0b19773Ec2A648aAA96c` (unverified) |
| Victim pool | JHY/BSC-USD pair `0x086Ecf61469c741a6f97D80F2F43342af3dBDB9B` |
| Flash source | V3 pool `0x36696169…2050` (25,000 USDT) |
| Attacker | EOA `0x00000000…ce8d` / contract `0x802a3890…1a55` |
| Attack tx | `0xb6a9055e3ce7f006391760fbbcc4e4bc8df8228dc47a8bb4ff657370ccc49256` |
| Loss | **+11,231.38 USDT** |
| Bug class | 100× dividend over-credit |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *JHY_exp* reproduction, 2024-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "JHY_exp" (rewrite)

Buy JHY, mint LP → sell cycles re-snapshot LP balance and credit 100× dividends → claim via removeLiquidity → +11.2K USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-JHY_exp` forks BSC at block **44,857,310**:

- PoC: sell #1 101,964 JHY ~14,391.31; sell #2 130,201 JHY ~17,119.93; repay 25,012.50; net **11,204.84** (tx `0xb6a9055e…9256`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/arithmetic/decimal-mismatch`.
