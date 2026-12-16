# 2024-04 — Sumer Money (Base): `CEther.repayBorrowBehalf` sends the overpayment **refund to `msg.sender` before** `repayBorrowBehalfInternal` runs — the Ether is already in `cash` while `totalBorrows` isn't yet reduced, so the exchange rate transiently **doubles**; supply 150 ETH, reenter in the callback, borrow cbETH/USDC against 2× collateral and redeem at the inflated rate: 310,570.85 USDC + 10.877 cbETH

**Incident summary:** Sumer Money is a Compound-v2 fork on Base (markets behind a `SumerProxy` delegatecall to a shared `CToken` implementation: **sdrETH** (`CEther`, impl `0x23811c17bac40500decd5fb92d4feb972ae1e607`, native ETH, `0x7b5969bB…91716DC`), **sdrUSDC** (`CErc20`, `0x142017b5…478c0c`), **sdrcbETH** (`CErc20`, `0x6345aF6D…79C4a4b`), Solidity v0.8.19). The Ether cToken reimplements `repayBorrowBehalf`: to refund overpayments it calls `msg.sender.call{value: received - borrows}('')` **before** `repayBorrowBehalfInternal` runs (contracts_CToken_CEther.sol:106-116). That callback is a reentrancy window into the *same* market while its accounting is inconsistent: the borrowed Ether has already been pulled into the cToken's balance (`getCashPrior()` up by the full borrow), but `totalBorrows` has **not yet been decreased**. With `exchangeRate = (totalCash + totalBorrows - totalReserves) / totalSupply` (contracts_CToken_CToken.sol:380-414) the same Ether is **double-counted** — once as `cash` and once as `totalBorrows` — so the rate jumps from **1.000000141 → 2.000000282** (exactly ~2×).

Attack (Base, block **13,076,768**, **Apr 12, 2024**, tx `0x619c44af9fedb8f5feea2dcae1da94b6d7e5e0e7f4f4a99352b6c4f5e43a4661`; attacker EOA `0xbb344544ad328b5492397e967fe81737855e7e77`, contract `0x13d27a2d66ea33a4bc581d5fefb0b2a8defe9fe7`):
1. supplies **150 ETH** to sdrETH right before opening the window, so its sdrETH is valued at the inflated rate;
2. calls `repayBorrowBehalf` to trigger the refund callback with `totalBorrows` still stale;
3. inside the callback **borrows all cbETH and remaining USDC** from the other two markets, collateralised by the over-valued sdrETH;
4. redeems the 150 ETH back at the inflated rate (costing only ~75 sdrETH), `claim()`s its timelocked borrow/redeem agreements, returns the flash-loaned 150 WETH + 645,000 USDC;
5. net **310,570.85 USDC + 10.877 cbETH (~$350K)**.

**Loss: ~$350K.** Bug class: **reentrancy (CEther-specific): external call to `msg.sender` before accounting state update in `repayBorrowBehalf`**.

| Field | Value |
|---|---|
| Date | Apr 12, 2024 (block **13,076,768**) |
| Chain / block | Base |
| Vulnerable contract | `CEther` (sdrETH) impl `0x23811c17bac40500decd5fb92d4feb972ae1e607` (v0.8.19) |
| Victim pool | sdrETH / sdrUSDC / sdrcbETH markets |
| Attacker | EOA `0xbb344544…7e77` / contract `0x13d27a2d…9fe7` |
| Attack tx | `0x619c44af9fedb8f5feea2dcae1da94b6d7e5e0e7f4f4a99352b6c4f5e43a4661` |
| Loss | **310,570.85 USDC + 10.877 cbETH** |
| Bug class | `repayBorrowBehalf` refund reentrancy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SumerMoney_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SumerMoney_exp" (rewrite)

Refund callback in `repayBorrowBehalf` → exchange rate 2× → borrow cbETH/USDC and redeem at inflated rate.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-SumerMoney_exp` forks Base at block **13,076,768**:

- PoC: rate 1.000000141 → 2.000000282; net **310,570.85 USDC + 10.877 cbETH** (tx `0x619c44af…4661`).
- Registry notes: classes `vuln/reentrancy/single-function`.
