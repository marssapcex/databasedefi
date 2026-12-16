# 2024-02 — ZoomerCoin: the staking contract prices a deposit with the **instantaneous Uniswap V2 spot reserves** and pays out an ETH "reward" of ~95% of that valuation **in the same call** (`ethPaid = amount·reserveWETH/reserveZOOMER/2·0.95`) — buy 3.699B ZOOMER to pump spot ~21.5×, deposit a slice, dump back: ~+3 ETH per round × 4 until the ETH balance is drained: ~14.39 ETH

**Incident summary:** The **ZOOMER staking/deposit contract** (`0x9700204D77A67A18eA8F1B47275897b21e5eFA97`) exposes a deposit function, selector **`0x72c4cff6(address token, uint256 amount)`**, that **at the moment of deposit** values the deposited ZOOMER using the instantaneous **Uniswap V2 spot reserves** of the ZOOMER/WETH pair (`0xC2C701110dE2b9503E98619d9c9e3017877b0f72`) and immediately pays the depositor an ETH "reward" worth ~95% of that valuation: `ethQuote = amount * reserveWETH / reserveZOOMER / 2`; `ethPaid = ethQuote * 0.95` (trace shows `getReserves()` read right before pricing, `ethQuote = 3,785,511,883,118,999,207 wei`, payout `3,596,236,288,963,049,246 wei`). The valuation is stored at the live price, so pumping the pool inflates it.

Attack (Ethereum mainnet, block **19,291,249**, **Feb 23, 2024**, tx `0x06d7e7436414c658a33452d28400799f3637e83930dcec39b3bd065dabc6ef04`; attacker EOA `0xb0380b6d7a63e7cbf274c3b3c8838abbd6bd4abe`, contract `0xa4854022f4c16f0abc3fdec300427f6179a3043b`, credit ChainAegis), repeated 5× inside a single **Balancer WETH flash loan**:
1. **pump** — buy ~3.699 **billion** ZOOMER for 199.9 ETH, raising spot ~21.5×;
2. **deposit** — `0x72c4cff6(ZOOMER, 30,265,400e18)` is priced at the pumped spot (~3.785 ETH quote) and instantly pays **~3.596 ETH**;
3. **dump** — sell the remaining ~3.669B ZOOMER back, recovering ~199.285 ETH → net ≈ **+2.98 ETH/round**;
4. after four profitable rounds the contract's ETH runs out; the 5th deposit reverts "Insufficient ETH balance": **+14.388 ETH** total.

**Loss: ~14.39 ETH.** Bug class: **spot-AMM-priced upfront reward (oracle manipulation) — under-collateralized instant payout**.

| Field | Value |
|---|---|
| Date | Feb 23, 2024 (block **19,291,249**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | ZOOMER staking `0x9700204D77A67A18eA8F1B47275897b21e5eFA97` (selector `0x72c4cff6`) |
| Token | ZoomerCoin `0x0D505C03d30e65f6e9b4Ef88855a47a89e4b7676` |
| Victim pool | ZOOMER/WETH pair `0xC2C701110dE2b9503E98619d9c9e3017877b0f72` |
| Attacker | EOA `0xb0380b6d…4abe` / contract `0xa4854022…043b` |
| Attack tx | `0x06d7e7436414c658a33452d28400799f3637e83930dcec39b3bd065dabc6ef04` |
| Loss | **~14.39 ETH** |
| Bug class | Spot-price oracle manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Zoomer_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (ChainAegis)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Zoomer_exp" (rewrite)

Pump spot 21.5× → deposit slice priced at pumped spot → ~3.596 ETH payout → dump: +2.98 ETH/round × 4 → **14.39 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-Zoomer_exp` forks Ethereum at block **19,291,249**:

- PoC: 4 successful claims × 3.596236288963049246 ETH, 5th reverts; **+14.388 ETH** (tx `0x06d7e743…ef04`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
