# 2023-12 — Floor Protocol `FlooringPeriphery`: `extMulticall()` executes `target.call(callData)` for each entry — **arbitrary target, arbitrary calldata, `msg.sender == periphery`, no access control** — while every user has granted the periphery `setApprovalForAll` on their blue-chip NFTs: 36 Pudgy Penguins in one tx (~$1.6M across collections)

**Incident summary:** Floor Protocol ("Flooring Lab") fractionalises blue-chip NFTs; to deposit, users `setApprovalForAll` on **FlooringPeriphery** (proxy `0x49AD262C49C7aA708Cc2DF262eD53B64A17Dd5EE`, impl `0xc538D17A6aAcC5271be5f51b891e2E92C8187edd`, Solidity v0.8.20, opt 1). The periphery exposes **`extMulticall(CallData[] calls)`**, which for each entry executes `calli.target.call(calli.callData)` — an arbitrary external call with `msg.sender == the periphery`, and **no access control whatsoever** (`src_Multicall.sol:39-72`); the NatSpec says "Allow trusted caller…" but the implementation never checks the caller. Because the periphery is an approved operator for every user who ever interacted, an attacker can instruct it to call `PPG.safeTransferFrom(victim, attacker, tokenId)`.

Attack (Ethereum mainnet, block **18,802,287**, **Dec 15, 2023**, tx `0xec8f6d8e114caf8425736e0a3d5be2f93bbea6c01a50a7eeb3d61d2634927b40`; other txs `0xfb9942…81d9c`, `0xa329b2…7ccf`; attacker EOA `0x4d0d746e0f66bf825418e6b3def1a46ec3c0b847`, contract `0x7e5433f02f4bf07c4f2a2d341c450e07d7531428`; victim `0xe5442aE87E0fEf3F7cc43E507adF786c311a0529`; Pudgy Penguins `0xBd3531dA5CF5857e7CfAA92426877b022e612cf8`):
1. builds **36 `safeTransferFrom` calls** — one per Pudgy Penguin the victim owns — and packs them into a single `extMulticall`;
2. the periphery, as authorised operator, transfers all of them;
3. PoC: victim balance 36 → 0, attacker 0 → 36 (PPG floor ≈ 11–12 ETH each ⇒ ~400 ETH this tx; **~$1.6M total** across BAYC, MAYC, Pudgy Penguins and others).

**Loss: ~$1.6M total; 36 PPG NFTs (~400 ETH) this PoC.** Bug class: **missing access control on an arbitrary-external-call multicall (confused-deputy / approval-abuse)**.

| Field | Value |
|---|---|
| Date | Dec 15, 2023 (block **18,802,287**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `FlooringPeriphery` impl `0xc538D17A6aAcC5271be5f51b891e2E92C8187edd` (proxy `0x49AD262C…d5EE`) |
| Entry point | `extMulticall(CallData[])` |
| Asset drained | Pudgy Penguins `0xBd3531dA…2cf8` (36 NFTs); BAYC/MAYC etc. |
| Victim (this tx) | `0xe5442aE8…0529` |
| Attacker | EOA `0x4d0d746e…b847` / contract `0x7e5433f0…1428` |
| Attack tx | `0xec8f6d8e114caf8425736e0a3d5be2f93bbea6c01a50a7eeb3d61d2634927b40` |
| Loss | **~$1.6M total; 36 PPG (~400 ETH) here** |
| Bug class | Public `extMulticall` drains approvals |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FloorProtocol_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FloorProtocol_exp" (rewrite)

`extMulticall` with 36 `PPG.safeTransferFrom(victim, attacker, id)` → 36 Penguins.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-FloorProtocol_exp` forks Ethereum at block **18,802,287**:

- PoC: victim 36 → 0 PPG; attacker 0 → 36 (tx `0xec8f6d8e…7b40`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
