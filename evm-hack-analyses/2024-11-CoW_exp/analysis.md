# 2024-11 — CoW Protocol solver router (ETH): an unverified solver swap-helper `0xA58c…0109` exposes an unauthenticated `uniswapV3SwapCallback` — it pays out via the **standing token approval the CoW `GPv2Settlement` had given it**, pulling the Settlement's residual WETH: 5.3733 WETH in this tx (~$59K campaign)

**Incident summary:** A *solver* in CoW Protocol is an externally-operated agent that fills orders by routing them through external venues. The solver's swap-helper/router `0xA58cA3013Ed560594557f02420ed77e154De0109` (Ethereum mainnet, **unverified**, solc 0.8.x) exposes a public **`uniswapV3SwapCallback(int256, int256, bytes)`** that lacks caller authentication — it does not verify that `msg.sender` is a real Uniswap V3 pool (nor that the "pool" is expected) and pays out the owed leg using the **standing token allowance granted to it by CoW Protocol's `GPv2Settlement`** (`0x9008D19f58AAbD9eD0D60971565AA8510560ab41`, v0.7.6; the Settlement held residual WETH). Anyone can call the callback directly with attacker-controlled data to route `WETH.transferFrom(settlement, attacker, amount)`.

Attack (Ethereum mainnet, fork at **21,135,437** (tx in **21,135,438**), **November 2024**, tx `0x2fc9f2fd393db2273abb9b0451f9a4830aa2ebd5490d453f1a06a8e9e5edc4f9`; attacker EOA `0x00baD13FA32E0000E35B8517E19986B93F000034`, contract `0x67004E26F800c5EB050000200075f049AA0090c3`):
1. calls the solver helper's `uniswapV3SwapCallback` directly with crafted deltas/data;
2. the helper pulls **5.373296932158610028 WETH** from the CoW Settlement's residual balance (WETH `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2`) and pays the caller;
3. net **+5.373296932158610028 ETH** in this tx; the DeFiHackLabs header cites **~$59K total** across the attacker's full campaign of similar txs.

**Loss: 5.37 WETH this tx (~$59K total).** Bug class: **missing caller authentication in a swap callback (unverified-pool / arbitrary-`transferFrom` via standing token approval)**.

| Field | Value |
|---|---|
| Date | November 2024 (block **21,135,438**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | CoW solver router `0xA58cA3013Ed560594557f02420ed77e154De0109` (unverified) |
| Victim / fund source | `GPv2Settlement` `0x9008D19f58AAbD9eD0D60971565AA8510560ab41` (v0.7.6) |
| Stolen token | WETH `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` |
| Attacker | EOA `0x00baD13F…0034` / contract `0x67004E26…90c3` |
| Attack tx | `0x2fc9f2fd393db2273abb9b0451f9a4830aa2ebd5490d453f1a06a8e9e5edc4f9` |
| Loss | **+5.3733 WETH (this tx); ~$59K campaign** |
| Bug class | Unauthenticated V3 callback → `transferFrom` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CoW_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CoW_exp" (rewrite)

Direct `uniswapV3SwapCallback` call → router pulls Settlement's residual WETH via its standing allowance.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-CoW_exp` forks Ethereum at block **21,135,437**:

- PoC: **5.373296932158610028 WETH** (tx `0x2fc9f2fd…c4f9`); campaign ~$59K.
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
