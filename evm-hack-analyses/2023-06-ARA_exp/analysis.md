# 2023-06 — ARA: a permissionless `swapExactInputSingle(amount, minOut, token, onBehalfOf)` swaps from a **pre-approved hot wallet** with `minOut = 0` — force the victim to sell 163,497 ARA (price crashes to ~0.57), buy 504,468 ARA with flash BUSDT, force the victim to buy 132,123 BUSDT worth (price ~11.75), dump: +124,914.92 BUSDT

**Incident summary:** The ARA project deployed a swap helper `0x7BA5dd9Bb357aFa2231446198c75baC17CEfCda9` exposing **`swapExactInputSingle(uint256 amount, uint256 minOut, address token, address onBehalfOf)`** (selector `0x135b43e9`). It holds an allowance from a project hot wallet (the `approvedAddress` `0xB817Ef68d764F150b8d73A2ad7ce9269674538E0`) and on call pulls `token` from that address, swaps on PancakeSwap V3 (ARA/BUSDT fee 0.01% pair `0x92974438C330d5c6790b4260e358e84513109872`), and sends the proceeds back to the approved address. The fatal property: **the function is permissionless**, letting anyone pick amount, direction, and **`minOut = 0`** — forcing the victim's capital to trade at any price.

Attack (BSC, fork block **29,214,010**, ~18 June 2023, tx `0xd87cdecd5320301bf9a985cc17f6944e7e7c1fbb471c80076ef2d031cc3023b2`; DODO `DPPOracle` `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` flash 1,202,701 BUSDT; ARA `0x5542958FA9bD89C96cB86D1A6Cb7a3e644a3d46e`, BUSDT `0x55d398326f99059fF775485246999027B3197955`; attacker EOA `0xf84efa8a9f7e68855cf17eaac9c2f97a9d131366`, contract `0x98e241bd3be918e0d927af81b430be00d86b04f9`; analysis: Beosin):
1. **forces the victim to sell low**: helper swaps **163,497 ARA** → BUSDT, crashing the price to ~**0.57 BUSDT/ARA**;
2. **buys the dip**: with 1,202,701 flash BUSDT, buys **504,468 ARA** (avg fill ~2.38), pushing price to ~10;
3. **forces the victim to buy high**: helper swaps **132,123 BUSDT** → ARA, pushing price to ~**11.75 BUSDT/ARA**;
4. **dumps** the 504,468 ARA for **1,327,615 BUSDT**, repays the loan, keeps **+124,914.92 BUSDT**; the victim wallet lost ~$407K of token value in a forced buy-high/sell-low round-trip.

**Loss: ~$125K attacker profit (victim whipsawed for ~$407K of token value).** Bug class: **missing access control on a swap-on-behalf helper + AMM spot-price manipulation (sandwich of a forced victim trade)**.

| Field | Value |
|---|---|
| Date | ~2023-06-18 (fork block **29,214,010**) |
| Chain / block | BSC |
| Vulnerable contract | ARA swap helper `0x7BA5dd9Bb357aFa2231446198c75baC17CEfCda9` |
| Victim | Pre-approved hot wallet `0xB817Ef68d764F150b8d73A2ad7ce9269674538E0` |
| Pool | PancakeSwap V3 ARA/BUSDT 0.01% `0x92974438C330d5c6790b4260e358e84513109872` |
| Flash source | DODO `DPPOracle` `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` |
| Attack tx | `0xd87cdecd5320301bf9a985cc17f6944e7e7c1fbb471c80076ef2d031cc3023b2` |
| Loss | **+124,914.92 BUSDT (~$125K)** |
| Bug class | Permissionless swap-on-behalf + spot-price sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ARA_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (analysis: Beosin)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ARA_exp" (rewrite)

`swapExactInputSingle(amount, minOut, token, onBehalfOf)` pulls from the approved wallet with `minOut = 0`. Force-sell 163,497 ARA (price ~0.57) → buy 504,468 ARA with flash BUSDT → force-buy 132,123 BUSDT of ARA (price ~11.75) → dump → **+124,914.92 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-ARA_exp` forks BSC at block **29,214,010**:

- PoC: DODO 1,202,701 BUSDT flash → force sell/buy on victim → dump → **+124,914.92 BUSDT** (tx `0xd87cdecd…23b2`).
- Registry notes: helper unverified; classes `vuln/access-control/missing-auth · vuln/logic/missing-allowance · vuln/oracle/price-manipulation · vuln/defi/slippage`.
