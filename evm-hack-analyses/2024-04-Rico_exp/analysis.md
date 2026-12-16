# 2024-04 — Rico/ricobank `Vat.flash`: the flash-mint callback uses the borrower address as the **call target** with attacker calldata — `code = USDC`, `data = transfer(attacker, bankBalance)` runs *with `msg.sender == BankDiamond`*: drain every token the diamond holds for 15,068 USDC

**Incident summary:** Ricobank (over-collateralized CDP stablecoin, RICO stable / RISK backstop) runs its logic behind a SolidState **Diamond** proxy, `BankDiamond` (`0x598C…CB3b`, implementation `0xc6D7b37FE18A3Dd007F9b1C3b339B8c6043b3ccf`, Solidity v0.8.19, optimizer 10,000 runs). The `Vat` facet (`src_vat.sol`) exposes **`flash(address code, bytes calldata data)`** (src_vat.sol:286-300):
it does `getBankStorage().rico.mint(code, _MINT)` — mint 2**128 RICO to `code` — then `(ok, result) = code.call(data)` with the attacker's `data`, then `rico.burn(code, _MINT)` to burn it back. The borrower address `code` is **both** the recipient of the flash-minted RICO **and the address `.call`-ed with arbitrary `data`** — and because the function runs inside the `BankDiamond` proxy, that low-level call is made with `msg.sender == BankDiamond`. Set `code = USDC` and `data = abi.encode(transfer(attacker, bankBalance))`: the token sees a `transfer` from the bank itself. The mint/burn of `2**128` RICO to the token address is irrelevant (tokens don't react to RICO; supply unchanged) and `flash` checks no solvency.

Attack (Arbitrum One, block **202,973,712**, **Apr 2024**, tx `0x5d2a94785d95a740ec5f778e79ff014c880bcefec70d1a7c2440e611f84713d6`; attacker EOA `0xc91cb089084f0126458a1938b794aa73b9f9189d`, contract `0x68d843d31de072390d41bff30b0076bef0482d8f`):
1. repeats `flash(token, transfer(attacker, bankBalance))` once per token the bank held — USDC, ARB, LINK, wstETH, WETH, USDC.e — sweeping **10,375.58 USDC + 2,478.24 ARB + 69.67 LINK + 0.2666 wstETH + 0.2872 WETH + 300 USDC.e**;
2. swaps everything to USDC on Uniswap V3;
3. walks away with **15,068.07 USDC (~$36K)** — every token drained.

**Loss: ~$36K.** Bug class: **arbitrary external call (confused-deputy) — flash-mint callback uses the borrower address as the call target with attacker-controlled calldata**.

| Field | Value |
|---|---|
| Date | Apr 2024 (block **202,973,712**) |
| Chain / block | Arbitrum One |
| Vulnerable contract | `Vat` facet `0xc6D7b37FE18A3Dd007F9b1C3b339B8c6043b3ccf` via `BankDiamond` |
| Victim | `BankDiamond` token reserves |
| Attacker | EOA `0xc91cb089…989d` / contract `0x68d843d3…2d8f` |
| Attack tx | `0x5d2a94785d95a740ec5f778e79ff014c880bcefec70d1a7c2440e611f84713d6` |
| Loss | **~$36K (15,068.07 USDC)** |
| Bug class | Arbitrary call in `flash()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Rico_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Rico_exp" (rewrite)

`flash(USDC, transfer(attacker, balance))` called as the Diamond → every token drained, swapped to 15,068 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-Rico_exp` forks Arbitrum at block **202,973,712**:

- PoC: 6 tokens drained; **15,068.068008 USDC** after swaps (tx `0x5d2a9478…13d6`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/dependency/unsafe-external-call`.
