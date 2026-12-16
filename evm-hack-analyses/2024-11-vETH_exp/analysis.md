# 2024-11 — vETH / Lambo.win (ETH): `VirtualToken.takeLoan(to, amount)` **mints unbacked vETH** against a debt and any `validFactories` caller can invoke it — `LamboFactory.addVirtualLiquidity(selector 0x6c0472da)` calls `takeLoan(pair, 300 ether)` straight into the Uniswap V2 pair, pulls a little BIF, and `pair.mint(address(0))` burns the LP shares: 300 unbacked vETH donated to the pool and never repaid — sandwich it: 132.51 ETH

**Incident summary:** Lambo.win's **`VirtualToken`** (vETH, `0x280A8955A11FcD81D72bA1F99d265A48ce39aC2E`, Ethereum, Solidity v0.8.23, optimizer 200) exposes a privileged **`takeLoan(to, amount)`** (src_VirtualToken.sol:90-102) that **mints brand-new vETH out of thin air** (`_mint(to, amount)`) and only records a debt against the recipient; it is callable by any address in `validFactories`. The protocol's **`LamboFactory`** (`0x62f250CF7021e1CF76C765deC8EC623FE173a1b5`, selector `0x6c0472da`) `addVirtualLiquidity(...)` is such a factory: it calls `takeLoan(pair, 300 ether)`, minting **300 unbacked vETH directly into the Uniswap V2 vETH/BIF pair** (`0x0634866dfd8F05019c2A6e1773dC64Cb5a5D3E6c`), pulls a small proportional amount of BIF (`0xAefEF41f5a0Bb29FE3d1330607B48FBbA55904CE`, `LamboToken` proxy) from the caller, then calls `pair.mint(address(0))` — adding liquidity whose LP shares are **burned to `address(0)`** so no one can ever withdraw them. Net: 300 vETH (~300 ETH) are **donated, unbacked, into the pool's reserves and never repaid** (no `repayLoan` anywhere in the tx; `LamboVEthRouter` `0x19C5538DF65075d53D6299904636baE68b6dF441`). The attacker captures the gift by sandwiching the `addVirtualLiquidity` call between a large round-trip swap.

Attack (Ethereum mainnet, block **21,184,778**, **2024-11-14**, tx `0x900891b4540cac8443d6802a08a7a0562b5320444aa6d8eed19705ea6fb9710b`; attacker EOA `0x713d2b652e5f2a86233c57af5341db42a5559dd1`, contract `0x351d38733de3f1e73468d24401c59f63677000c9`):
1. flash-loans **32,560 WETH** from Balancer (fee 0);
2. **`buyQuote`** — cashes 32,560 ETH into the protocol 1:1 for 32,560 vETH, swaps into the pair and pulls out **13,128,660 BIF** (cornering the pool's BIF);
3. calls `addVirtualLiquidity` (the 300-vETH unbacked donation);
4. **`sellQuote`** — sells the vETH back and cashes out 32,692.717029 vETH; repays the flash loan;
5. net **+132.513468 ETH** in this leg (vETH-BIF); the campaign across 3 attackers totals **~$447K**.

**Loss: ~$447K total (132.51 ETH PoC).** Bug class: **unbacked token minting into an AMM pair (broken `x·y=k` invariant via virtual-liquidity loan)**.

| Field | Value |
|---|---|
| Date | 2024-11-14 (block **21,184,778**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `VirtualToken` (vETH) `0x280A8955A11FcD81D72bA1F99d265A48ce39aC2E` (v0.8.23) |
| Exploited entry | `LamboFactory.addVirtualLiquidity` `0x62f250CF7021e1CF76C765deC8EC623FE173a1b5` |
| Victim pool | vETH/BIF V2 pair `0x0634866dfd8F05019c2A6e1773dC64Cb5a5D3E6c` |
| Attacker | EOA `0x713d2b65…9dd1` / contract `0x351d3873…00c9` |
| Attack tx | `0x900891b4540cac8443d6802a08a7a0562b5320444aa6d8eed19705ea6fb9710b` |
| Loss | **+132.51 ETH (leg); ~$447K total** |
| Bug class | Unbacked `takeLoan` mint sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *vETH_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "vETH_exp" (rewrite)

Corner BIF with vETH → `addVirtualLiquidity` donates 300 unbacked vETH to pair → sell back at inflated ratio.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-vETH_exp` forks Ethereum at block **21,184,778**:

- PoC: 32,560 WETH flash; cashIn 32,560.203561 / cashOut 32,692.717029 vETH; **+132.513468 ETH** (tx `0x900891b4…710b`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/access-control/broken-logic`.
