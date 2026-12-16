# 2024-11 — ERC1967Proxy `0xb7E1…` (BSC): its fat entry point (selector `0x9b3e9b92`) both creates and settles orders with **no access control**, trusting the caller's order payload and amounts — forge an order with an empty amounts array and 0 USDT in, then settle it against the proxy's live USDT balance (minting 2× receipt tokens): 8,484.92 USDT

**Incident summary:** `0xb7E1D1372f2880373d7C5a931cDbAA73C38663C6` (BSC, ERC1967Proxy, Solidity v0.8.20, optimizer 200, logic delegated to an **unverified** impl) is an upgradeable order/escrow contract: `nextOrderId` in storage slot 0 (ticking 176 → 177 → 178), per-order `bytes32` payload records, and a receipt/share token (`0x7570FDAd10010A06712cae03D2fC2B3A53640aa4`, impl `0x28221c…`). Its single fat entry point — **selector `0x9b3e9b92`** — both **creates** orders and **settles** them, with **no access control** (anyone can call through the proxy) and it **trusts the caller-supplied order payload and caller-supplied "amount" array verbatim** — no signature, no on-chain verification that a referenced order was funded, no check that the payout is backed by anything the caller deposited (forged-order settlement).

Attack (BSC, block **44,294,726**, **Nov 24, 2024**, tx `0x864d33d006e5c39c9ee8b35be5ae05a2013e556be3e078e2881b0cc6281bb265`; attacker EOA `0x9f2eceC0145242c094b17807f299Ce552A625ac5`, contract `0x9b78b5d9feBCE2B8868Ea6EE2822cb482a85AD74`):
1. **forges an order** — calls `0x9b3e9b92` with an empty amounts array and an attacker-chosen `bytes32` payload (`fixedData1`): order **#177** is minted entirely from attacker-controlled data while transferring **0** USDT in;
2. **settles the forged order against the vault** — calls `0x9b3e9b92` again with `[orderId = 177]` and `[amount = 8,484.92e18]` (the proxy's *entire* live USDT balance): the contract transfers **all 8,484.92 USDT** to the attacker and mints 16,969.84 receipt tokens twice (33,939.68) as accounting "shares";
3. dumps the 8,484.92 USDT via PancakeRouter for **13.04 BNB (~$8.5K)** to the EOA; the dangling receipt tokens stay on the attack contract.

**Loss: ~$8.5K (8,484.92 USDT).** Bug class: **missing access control + unvalidated user-supplied accounting (forged-order settlement)**.

| Field | Value |
|---|---|
| Date | Nov 24, 2024 (block **44,294,726**) |
| Chain / block | BSC |
| Vulnerable contract | ERC1967Proxy `0xb7E1D1372f2880373d7C5a931cDbAA73C38663C6` (v0.8.20) |
| Receipt token | `0x7570FDAd10010A06712cae03D2fC2B3A53640aa4` |
| Attacker | EOA `0x9f2eceC0…5ac5` / contract `0x9b78b5d9…AD74` |
| Attack tx | `0x864d33d006e5c39c9ee8b35be5ae05a2013e556be3e078e2881b0cc6281bb265` |
| Loss | **8,484.92 USDT (~$8.5K)** |
| Bug class | Forged order settlement |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *proxy_b7e1_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "proxy_b7e1_exp" (rewrite)

Forge order with 0 USDT in → settle with amount = proxy's whole USDT balance → drain reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-proxy_b7e1_exp` forks BSC at block **44,294,726**:

- PoC: order #177 forged; **8,484.92 USDT → 13.04 BNB** (tx `0x864d33d0…b265`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
