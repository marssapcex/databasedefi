# 2024-06 — WILL "trading" (BSC): the expiry buy-back is sized at **1.8× the short notional** (`totalPosition + 0.8·totalPosition`) and executed with **no slippage limit** (`minTokensToReceive = 0`) — open a `margin = 0` self-short that is **instantly expired** (its dump already depressed WILL), buy WILL cheap, then let `settleExpiredPositions` buy back at the attacker-set price: +52,434.57 USDT

**Incident summary:** **`trading`** (`0x566777eD780dbbe17c130AE97b9FbC0A3Ab829DF`, BSC, Solidity v0.8.24, optimizer 200) is a leverage short-selling + staking contract operating against a single WILL/USDT PancakeSwap pool (`0x1aaA8e1Fd2f4137bbf83bD40D08746ce2862ed55`; WILL `0xe38593e7F4f2411E0C0aB74589A7209681ab4B1d`, fee-on-transfer, v0.6.12). `placeSellOrder(usdtAmount, margin, minUsdtReceived)` (trading.sol:265) pulls USDT and **sells the equivalent WILL into the pool** to realize the short; expired positions close by selling USDT for WILL again. Two flaws compose: (1) **the expiry buy-back is sized at 1.8× the short notional** — `updateExpiredOrders()` (506) computes `expiredNotClosedUSDT = totalPosition + 0.8 * totalPosition` (512-513), i.e. **180% of the short**, and `settleExpiredPositions` spends that entire amount of the *contract's own* USDT to buy WILL on PancakeSwap; (2) **that buy-back has no slippage protection** — the PoC calls `settleExpiredPositions(0)` so `minTokensToReceive = 0` (542-548), executing at whatever price the attacker has set the pool to.

Attack (BSC, fork at **39,979,796**, **June 2024**, txs `0xc12ccc3bdaf3f0ec1efa09d089a0c1dbad05519e1eb0fa6475ffcc6317cbde4d` (TX1) and `0xefe58a14…9415e9` (TX2); attacker EOA `0xb6911dee6a5b1c65ad1ac11a99aec09c2cf83c0e`, contract `0x63b4de190c35f900bb7adf1a13d66fb1f0d624a1`):
1. **opens a self-short with `margin = 0`**, making the order **instantly expired** (`closeTime = block.timestamp`, 303-304) — and making the contract dump ~3.19M WILL into the pool, leaving it holding ~141,630 USDT;
2. **buys WILL cheaply** for itself (88,000 USDT → 3.23M WILL) while WILL is depressed;
3. lets `settleExpiredPositions` spend the contract's own USDT — 180% of the notional, at zero min-out — to buy WILL back at the attacker's price;
4. totals: spent 159,000.00, received 211,434.57; net **+52,434.57 USDT (~$52.8K)**.

**Loss: ~52,434 USDT.** Bug class: **manipulable AMM settlement: over-sized buy-back + missing slippage guard, sandwiched**.

| Field | Value |
|---|---|
| Date | June 2024 (fork **39,979,796**) |
| Chain / block | BSC |
| Vulnerable contract | `trading` `0x566777eD780dbbe17c130AE97b9FbC0A3Ab829DF` (v0.8.24) |
| Victim pool | WILL/USDT pair `0x1aaA8e1Fd2f4137bbf83bD40D08746ce2862ed55` |
| Token | WILL `0xe38593e7F4f2411E0C0aB74589A7209681ab4B1d` |
| Attacker | EOA `0xb6911dee…3c0e` / contract `0x63b4de19…24a1` |
| Attack tx | `0xc12ccc3b…cbde4d`, `0xefe58a14…9415e9` |
| Loss | **+52,434.57 USDT** |
| Bug class | 1.8× zero-slippage buy-back |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Will_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Will_exp" (rewrite)

`margin=0` self-short expires instantly → buy WILL cheap → `settleExpiredPositions(0)` buys 1.8× at attacker price.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-Will_exp` forks BSC at block **39,979,796**:

- PoC: spent 159,000.00 / received 211,434.57 USDT; net **+52,434.57** (txs `0xc12ccc3b…`, `0xefe58a14…`).
- Registry notes: classes `vuln/defi/slippage · vuln/defi/sandwich-attack`.
