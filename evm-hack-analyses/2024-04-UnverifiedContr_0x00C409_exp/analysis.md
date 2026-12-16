# 2024-04 — Unverified contract `0x00C409…003b` (ETH): an AMM-style contract that **queries its caller (`msg.sender`) for reserves, balances and AMM math** — the attacker contract answers with fabricated values, so a swap priced off the callback drains the contract's own WETH: 18.27 WETH

**Incident summary:** An unverified AMM-style contract at **`0x00C409001C1900DdCdA20000008E112417DB003b`** on Ethereum mainnet (holding ETH/WETH) implements a swap whose pricing **queries the caller (`msg.sender`) for reserves, balances and the AMM math** — untrusted external callbacks trusted as a price feed. The attacker hosts the callback stubs on their own contract and feeds fabricated reserves/quotes, so the swap executes at a price of the attacker's choosing and pays out the contract's WETH.

Attack (Ethereum mainnet, block **19,255,512**, **Apr 18, 2024**, tx `0x998f1da472d927e74405b0aa1bbf5c1dbc50d74b39977bed3307ea2ada1f1d3f`; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` hosting the callback stubs; victim unverified, PoC compiled with Solc 0.8.34):
1. calls the contract's swap, supplying callbacks that report manipulated reserves/balances;
2. the contract trusts them and prices the trade accordingly;
3. drains its ETH/WETH holdings: **+18.266482869645213695 WETH (~$56K)**.

**Loss: ~18.27 WETH (~$56K).** Bug class: **untrusted external callback / price-feed manipulation — AMM-style contract that queries the caller for reserves, balances, and AMM math**.

| Field | Value |
|---|---|
| Date | Apr 18, 2024 (block **19,255,512**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | unverified `0x00C409001C1900DdCdA20000008E112417DB003b` |
| Victim funds | ETH/WETH held in the contract |
| Attacker | PoC `0x7FA9385b…1496` |
| Attack tx | `0x998f1da472d927e74405b0aa1bbf5c1dbc50d74b39977bed3307ea2ada1f1d3f` |
| Loss | **+18.2665 WETH** |
| Bug class | Caller-supplied AMM callback |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UnverifiedContr_0x00C409_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UnverifiedContr_0x00C409_exp" (rewrite)

Attacker-hosted callbacks feed fake reserves → contract misprices swap → **+18.27 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-UnverifiedContr_0x00C409_exp` forks Ethereum at block **19,255,512**:

- PoC: **+18.266482869645213695 WETH** (tx `0x998f1da4…1d3f`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/dependency/unsafe-external-call`.
