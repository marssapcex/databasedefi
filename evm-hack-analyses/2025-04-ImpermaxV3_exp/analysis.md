# 2025-04 — Impermax V3 (Base): `restructureBadDebt(tokenId)` forgives an underwater borrower's debt down to a haircut — but writes only `totalBorrows`, **no cash repaid** — and the attacker is **both the lender and the borrower** of the same WETH market: borrow the whole pool, restructure your own debt from 201.59 → 60.09 WETH, repay, redeem: 34.60 WETH

**Incident summary:** Impermax V3 is a leveraged-LP/lending protocol on Base: `TokenizedUniswapV3Position` (`0xa68F6075ae62eBD514d1600cb5035fa0E2210ef8`) wraps a Uni V3 LP range as ERC-721 with `getPositionData()` returning token amounts **plus accrued Uni-V3 fees**; `ImpermaxV3Borrowable` (`0x4E34…` → pool) is an ERC20 lending pool whose share price is `exchangeRate = (totalBalance + totalBorrows) * 1e18 / totalSupply` (ImpermaxV3Borrowable.sol:1009-1015) — i.e. outstanding debt counts as fully recoverable; `ImpermaxV3Collateral` (`0xc1D49fa32d150B31C4a5bf1Cbf23Cf7Ac99eaF7d`, Solidity v0.5.16, optimizer 999,999) has **`restructureBadDebt(tokenId)`** (742-line contract, :982) that, for any *underwater* position, **forgives the borrower's debt down to its collateral ratio** — meant to socialise losses on insolvent loans. The attacker became **both the only lender and the only borrower** in the same WETH market (the WETH/USDC 0.002% Uni V3 pool `0x1C450D7d1FD98A0b04E30deCFc83497b33A4F608` market): self-induced bad-debt restructuring + share/debt accounting asymmetry (lender == borrower).

Attack (Base, block **29,437,439**, **26 April 2025** 10:43 UTC, tx `0xde903046b5cdf27a5391b771f41e645e9cc670b649f7b87b1524fc4076f45983`; attacker EOA `0xe3223f7e3343c2c8079f261d59ee1e513086c7c3`, contract `0x98e938899902217465f17cf0b76d12b3dca8ce1b`):
1. **pre-deposits 166.99 WETH** into the `Borrowable` via `mint()` → 164.75 WETH of shares (now owns essentially the whole lending pool);
2. opens a self-owned LP position and inflates its collateral valuation (reportedly via 100+ wash swaps through the Uni V3 pool) — accrued fees at full weight inflate apparent value;
3. **borrows the entire pool**: `borrow(255, …, 201.59 WETH)` — cash → 0, but `outstandingDebt` keeps shares valuable;
4. **`restructureBadDebt(255)`** — the position is underwater → the protocol writes the attacker's own 201.59 WETH debt down to **60.09 WETH** (~70% haircut), decrementing only `totalBorrows`, no cash repaid;
5. repays the reduced 60.09 WETH, redeems the LP, redeems the shares for 60.09 WETH; net **≈ +34.60 WETH (~$62.6K)** in this run; ~**$300K** total across pools (QuillAudits/SlowMist).

**Loss: ~$300K total (34.60 WETH PoC).** Bug class: **self-induced bad-debt restructuring + share/debt accounting asymmetry (lender == borrower)**.

| Field | Value |
|---|---|
| Date | 26 April 2025 (block **29,437,439**) |
| Chain / block | Base |
| Vulnerable contract | `ImpermaxV3Collateral` `0xc1D49fa32d150B31C4a5bf1Cbf23Cf7Ac99eaF7d` (v0.5.16) |
| Position tokenizer | `TokenizedUniswapV3Position` `0xa68F6075ae62eBD514d1600cb5035fa0E2210ef8` |
| Victim pool | Impermax V3 WETH/USDC market on Uni V3 0.002% pool `0x1C450D7d1FD98A0b04E30deCFc83497b33A4F608` |
| Attacker | EOA `0xe3223f7e…c7c3` / contract `0x98e93889…ce1b` |
| Attack tx | `0xde903046b5cdf27a5391b771f41e645e9cc670b649f7b87b1524fc4076f45983` |
| Loss | **≈ +34.61 WETH (~$62.6K); ~$300K total** |
| Bug class | `restructureBadDebt` self-liquidation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-ImpermaxV3_exp/ImpermaxV3_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ImpermaxV3_exp" (rewrite)

Mint 166.99 WETH shares → inflate LP collateral → borrow 201.59 WETH → `restructureBadDebt(255)` → debt 60.09 → redeem.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-27-ImpermaxV3_exp` forks Base at block **29,437,439**:

- PoC: net out of Borrowable ≈ **+34.61 WETH** (tx `0xde903046…5983`).
- Registry notes: classes `vuln/logic/liquidation-logic · vuln/arithmetic/precision-loss`.
