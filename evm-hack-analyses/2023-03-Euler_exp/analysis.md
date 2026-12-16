# 2023-03 — Euler Finance ($197M): `donateToReserves()` lets a borrower burn its own eToken collateral, making itself liquidatable — `liquidate(violator, DAI, DAI)` then pays out far more eDAI than real and `withdraw` drains the 38.9M DAI protocol reserves

**Incident summary:** Euler's **EToken** accounting keeps a per-asset `totalBalances` and per-user balances; `mint()` mints eToken **and** records equal dToken debt; **`donateToReserves(subAccountId, amount)`** burns `amount` of the caller's own eToken and credits the protocol reserve pool. The bug is in `liquidate`'s solvency math: it compares eToken value against dToken value but **allows the debt asset and the collateral to be the same token** (self-liquidation), and — crucially — the liquidation logic **trusts the balance bookkeeping corrupted by a donation** to settle debt against phantom reserves.

Attack (Ethereum mainnet, fork block **16,817,995**, **13 March 2023**, tx `0xc310a0affe2169d1f6feec1c63dbc7f7c62a887fa48795d327d4d2da2d6b111d` + follow-ups; vulnerable contract `0x27182842E098f60e3D576794A5bFFb0777E025d3`; live attacker `0x667104666D076800fE0e5C9eca1A4Fb1484fC6AA`):
1. **flash-loans 30M DAI** from Aave V2;
2. **violator account**: `deposit(20M DAI)` → 19.56M eDAI; `mint(200M)` → +195.68M eDAI & +200M dDAI; `repay(10M)`; `mint(200M)` again; then **`donateToReserves(100M)`** — burns 100M of the violator's eDAI, collapsing its collateral below its debt, making it **liquidatable**;
3. **liquidator account**: calls **`liquidate(violator, DAI, DAI, …)`** — repays the violator's dDAI and receives eDAI collateral + liquidation discount; the corrupted accounting yields **317,792,963 eDAI**;
4. **`withdraw(0, DAI.balanceOf(Euler_Protocol))`** pulls **38,904,507.35 DAI** (the entire protocol reserve) out;
5. repays the 30M DAI flash loan, keeps **8,877,507.35 DAI** net in this PoC; the live attack drained **~$197M** across DAI/USDC/WBTC/stETH.

**Loss: ~$197M (38,904,507.35 DAI in protocol reserves; this PoC nets 8,877,507.35 DAI).** Bug class: **accounting/logic flaw — `donateToReserves` lets a user destroy collateral backing its own debt, combined with a self-liquidation path that uses inflated collateral to absorb the violator's debt and seize reserves**.

| Field | Value |
|---|---|
| Date | March 13, 2023 (fork block **16,817,995**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Euler protocol `0x27182842E098f60e3D576794A5bFFb0777E025d3` (Exec/Liquidation module) |
| Victim pool | Euler protocol DAI reserves (38,904,507.35 DAI) |
| Attacker EOA | `0x667104666D076800fE0e5C9eca1A4Fb1484fC6AA` |
| Attack tx | `0xc310a0affe2169d1f6feec1c63dbc7f7c62a887fa48795d327d4d2da2d6b111d` |
| Loss | **~$197M** (8,877,507.35 DAI net in PoC) |
| Bug class | Self-liquidation after `donateToReserves` → corrupted collateral accounting |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Euler_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Euler_exp" (rewrite)

`donateToReserves` burns the caller's eToken. The violator deposits 20M DAI, mints/repays/mints (borrowing 200M dDAI twice), then donates 100M eDAI — becoming underwater. `liquidate(violator, DAI, DAI)` on the corrupted books yields 317,792,963 eDAI, and `withdraw` empties the 38.9M DAI reserve. Flash loan 30M DAI (Aave V2); net **8,877,507.35 DAI**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-Euler_exp` forks Ethereum at block **16,817,995**:

- PoC: Aave 30M DAI → violator deposit/mint/repay/mint → `donateToReserves(100M)` → `liquidate(DAI, DAI)` → 317,792,963 eDAI → withdraw 38.9M DAI → **+8,877,507.35 DAI** (tx `0xc310a0af…111d`).
- Registry notes: classes `vuln/logic/liquidation-logic · vuln/logic/incorrect-state-transition`.
