# 2023-04 — Paribus Finance: `PToken.redeemFresh()` sends the underlying out **before** decrementing `accountTokens`; pETH pays native ETH so the attacker's `receive()` re-enters a *different* market (pUSDT borrow, pWBTC borrow) whose per-market `nonReentrant` is not locked and whose `borrowAllowed` sees the stale collateral: ~$0.79M on Arbitrum

**Incident summary:** **Paribus Finance** is a Compound V2 fork on Arbitrum (Solidity v0.5.17, optimizer 200 runs): `Unitroller` `0x2130C8…A545` in front of `Comptroller`, per-asset `PToken` markets (pETH `0x375Ae76F0450293e50876D0e5bDC3022CAb23198`, pUSDT `0xD3e323…41f41`, pWBTC `0x367351…1863`). In `PToken.redeemFresh()` (lines 611-615), the underlying is sent to the redeemer **before** the redeemer's pToken balance is decremented. Because the pETH market pays out **native ETH**, `doTransferOut` hands control to the redeemer's `receive()` while its collateral is still fully on the books. The per-market `nonReentrant` modifier locks pETH only — `borrow` on pUSDT/pWBTC are **different PToken contracts**, so no lock applies, and the comptroller's `borrowAllowed` reads the **stale** `getAccountSnapshot` (collateral not yet removed).

Attack (Arbitrum, block **79,308,097**, 11 April 2023, tx `0x0e29dcf4e9b211a811caf00fc8294024867bffe4ab2819cc1625d2e9d62390af`; PoC `ContractTest` `0x7FA9385b…1496` + `Exploiter`):
1. flash-loans **200 WETH + 30,000 USDT** from Aave V3;
2. mints pETH (100 ETH via helper + 100 ETH directly) and pUSDT (30,000 USDT) collateral, enters all markets;
3. calls `pETH.borrow(13.075 ETH)` to bring pETH cash to a useful level;
4. calls **`pETH.redeem(~100 ETH)`** — inside `redeemFresh`, the 99.99 ETH `doTransferOut` lands in the attacker's `receive()` **before** `accountTokens[redeemer]` is zeroed;
5. from that `receive()`, calls **`pUSDT.borrow(50,122 USDT)`** and **`pWBTC.borrow(0.755 WBTC)`** — liquidity checks pass on stale collateral;
6. the redeem completes, the helper redeems its 100 ETH, the flash loan is repaid (200.1 WETH + 30,015 USDT), and the attacker converts the borrowed USDT/WBTC to WETH via Curve.

**Loss: ~$0.79M reported (PoC nets 35.23 WETH ≈ ~$66K residual after repaying the flash loan).** Bug class: **reentrancy — CEI violation (external transfer before state write) crossing per-market `nonReentrant` guards**.

| Field | Value |
|---|---|
| Date | 2023-04-11 (fork block **79,308,097**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `PToken.redeemFresh()` (Compound V2 fork); pETH `0x375Ae76F0450293e50876D0e5bDC3022CAb23198` |
| Victim markets | pETH, pUSDT `0xD3e323…41f41`, pWBTC `0x367351…1863`; Unitroller `0x2130C8…A545` |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` + `Exploiter` |
| Attack tx | `0x0e29dcf4e9b211a811caf00fc8294024867bffe4ab2819cc1625d2e9d62390af` |
| Loss | **~$0.79M (PoC: 35.23 WETH)** |
| Bug class | Cross-market reentrancy via `redeemFresh` CEI violation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Paribus_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Paribus_exp" (rewrite)

`redeemFresh()` transfers ETH before clearing `accountTokens`. Re-entering from `receive()` to borrow on pUSDT (50,122) and pWBTC (0.755) passes `borrowAllowed` on stale collateral, since the per-market lock does not cover other markets. Flash 200 WETH + 30,000 USDT from Aave V3; net **35.23 WETH** in this fork PoC (~$0.79M live).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-Paribus_exp` forks Arbitrum at block **79,308,097**:

- PoC: Aave V3 200 WETH + 30,000 USDT → mint pETH/pUSDT → `pETH.borrow(13.075 ETH)` → `redeem` → reenter `pUSDT.borrow(50,122)` + `pWBTC.borrow(0.755)` → **35.23 WETH** (tx `0x0e29dcf4…90af`).
- Registry notes: v0.5.17 opt 200; classes `vuln/reentrancy/cross-contract · vuln/logic/incorrect-order-of-operations`.
