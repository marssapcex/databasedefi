# 2024-08 — OMPxContract (ETH): `purchase()` quotes off `getBuyBackPrice(msg.value)` — which **subtracts the incoming ETH back out** before dividing — plus a 1.5× markup, while `buyBack()` quotes off the **full** balance that now includes the retained ~8/9 of the deal: a thin (~5.69 ETH) reserve vs a 100 ETH flash purchase makes the buyback price *higher* than the effective purchase price — 7 loops empty the reserve: 4.3729 ETH

**Incident summary:** **`OMPxContract`** (`0x09A80172ED7335660327cD664876b5df6FE06108`, Ethereum, 2018-era Solidity 0.4.21) is a self-contained ETH↔OMPX exchange acting as its own market-maker (`OMPxToken` `0x633B041C41f61D04089880D7B5C7ED0F10fF6f85`). `purchase(tokensToPurchase, maxPrice)` (374-419) takes ETH (9% system support fee to `feeBalance`, excess refunded) and `buyBack(tokensToBuyBack, minPrice)` (422-435) pays ETH. Both price off `getBuyBackPrice = (contractEthBalance − feeBalance) · 1e18 / token.totalSupply()` (347-359). The flaw is a **directional asymmetry on a thin reserve**: `purchase()` quotes via `getBuyBackPrice(msg.value)`, which **subtracts the incoming `msg.value` back out** of the balance before dividing (354), then applies a fixed **1.5×** discount-coefficient markup; `buyBack()` quotes via `getBuyBackPrice(0)` — the **full** current balance, which now *includes* the ~8/9 of the deal that `purchase()` just retained. When the standing reserve (≈5.69 ETH net of fee) is tiny relative to the ETH pushed in (100 ETH), buying the entire OMPX pool and immediately selling it back yields a buyback price *higher* than the effective purchase price: every round-trip drains net ETH.

Attack (Ethereum mainnet, tx `0x…`; attacker EOA `0x40d115198d71cab59668b51dd112a07d273d5831`, contract `0xfaddf57d079b01e53d1fe3476cc83e9bcc705854`):
1. flash-borrows **100 WETH** from Balancer, unwraps to ETH;
2. loops **7 times**: `purchase(entirePool, maxPrice=1e13)` with 100 ETH (most refunded), then `buyBack(entirePool, minPrice=1)`;
3. each loop nets a shrinking slice of the reserve (2.52 → 1.07 → 0.46 → … ETH) until empty;
4. repays the flash loan; keeps **4.372869914943298 ETH (~$11,527)** — the contract's entire ETH reserve.

**Loss: 4.3729 ETH (~$11,527).** Bug class: **purchase/buyback price asymmetry round-trip drain (incorrect price calculation / state transition)**.

| Field | Value |
|---|---|
| Date | August 2024 |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `OMPxContract` `0x09A80172ED7335660327cD664876b5df6FE06108` (0.4.21) |
| Victim / pool | `OMPxContract` itself; OMPX `0x633B041C41f61D04089880D7B5C7ED0F10fF6f85` |
| Attacker | EOA `0x40d11519…5831` / contract `0xfaddf57d…5854` |
| Loss | **4.3729 ETH (~$11,527)** |
| Bug class | Price asymmetry round-trip |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OMPxContract_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OMPxContract_exp" (rewrite)

Flash 100 ETH → 7× `purchase(all)`/`buyBack(all)` → each loop nets reserve slice → 4.37 ETH out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-OMPxContract_exp` reproduces the July/August 2024 incident:

- PoC: 100 WETH Balancer flash; 7 loops; **+4.372869914943298 ETH** (~$11,527).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/logic/price-calculation`.
