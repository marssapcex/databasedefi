# 2024-04 — Hoppy The Frog (ETH): on a taxed sell, `_transfer` **itself** calls `swapTokensForEth` dumping the contract's own HOPPY into the **same pair mid-transaction** — bring the hoard to exactly 1 wei over `_taxSwapThreshold` and sell: the forced swap crashes the price, then your sell executes against the skewed reserves, then buy back cheap: +0.3788 WETH

**Incident summary:** **`Hoppy`** (`0xE5c6F5fEF89B64f36BfcCb063962820136bAc42F`, Ethereum, Solidity v0.8.23, optimizer 1 run; 9 decimals, fixed supply 420,690,000,000,000 HOPPY, owner renounced, `_taxWallet` `0x8B75ce8e330bA0EE5fB3a2B47b9e9b4260C08438`, `_transferTax = 70%` once `_buyCount > 0`) is a copy-paste meme tax token. On every taxed transfer it skims a fee into its own balance, and whenever a **sell into the pair** arrives while the contract's hoard exceeds `_taxSwapThreshold`, `_transfer` *itself* calls `swapTokensForEth(...)` — dumping the contract's accumulated HOPPY into the **same** HOPPY/WETH pair mid-transaction and forwarding the ETH to the tax wallet (Hoppy.sol:245-258). The attacker turns that forced, contract-initiated sell into a sandwich they control.

Attack (Ethereum mainnet, block **19,570,744**, **Apr 2024**, tx `0x6fb7f8e9eb09d6ae17dbe82b2b42f46f64fb9c3197438b68ecf03e832d5fc791`; attacker EOA `0x676c3262e8f0fba0031a93ea74ff801b99ac177b`, contract `0xc976ed4b25e1e7019ff34fb54f4e63b1550b70c3`; HOPPY/WETH pair `0x53EeF67F96ccb71fB1750Df973fB9e8C82096759`; flash 7,485.23 HOPPY from Uni V3 pool `0xaA6f337f16E6658d9c9599c967D3126051b6c726`; credit ChainAegis):
1. **flash-borrows** 7,485.23 HOPPY;
2. **sell #1** 3,071.4 HOPPY for 2.163 WETH (pays the 70% transfer tax, topping up the contract's hoard toward the threshold);
3. **tops up 1 wei**: `transfer(address(Hoppy), 206,900,000,001)` takes the contract's own balance from 4,206,900,000,000 to **exactly 4,206,900,000,001** — one wei above `_taxSwapThreshold = 4,206,900,000,000`;
4. **sell #2** 4,206.9 HOPPY — inside the router's `transferFrom(attacker → pair)`, `_transfer` sees `contractBalance > threshold` and **auto-swaps its own 4,206.9 HOPPY** into the pair first (crashing the price, ~2.28 WETH to the tax wallet), then the attacker's sell executes against the skewed reserves for 1.744 WETH;
5. **buy-back** at the crashed price: spends 3.529 WETH for 7,560.08 HOPPY, repays the flash (7,485.23 + ~74.85 fee) → **+0.3788248080208572 WETH**.

**Loss: ~0.38 WETH (PoC) plus ~2.28 WETH bled to the tax wallet.** Bug class: **tax-token internal auto-swap manipulation (self-sandwich of the contract's own `swapTokensForEth`) on a fee-on-transfer AMM path**.

| Field | Value |
|---|---|
| Date | Apr 2024 (block **19,570,744**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Hoppy` `0xE5c6F5fEF89B64f36BfcCb063962820136bAc42F` (v0.8.23) |
| Victim pool | HOPPY/WETH pair `0x53EeF67F96ccb71fB1750Df973fB9e8C82096759` |
| Attacker | EOA `0x676c3262…177b` / contract `0xc976ed4b…70c3` |
| Attack tx | `0x6fb7f8e9eb09d6ae17dbe82b2b42f46f64fb9c3197438b68ecf03e832d5fc791` |
| Loss | **+0.3788 WETH** |
| Bug class | Forced contract auto-swap sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HoppyFrogERC_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (ChainAegis)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HoppyFrogERC_exp" (rewrite)

Top hoard to threshold+1 wei → sell triggers forced auto-swap → price crash → buy back → **+0.3788 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-HoppyFrogERC_exp` forks Ethereum at block **19,570,744**:

- PoC: flash 7,485.23 HOPPY; net **+0.378824808020857200 WETH** (tx `0x6fb7f8e9…c791`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/sandwich-attack`.
