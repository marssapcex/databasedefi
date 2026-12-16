# 2024-05 — TSURU Wrapper (Base): `onERC1155Received` is a **plain external function with no access control** that blindly mints `amount × ERC1155_RATIO` to the `from` argument it is handed — only checking `id == tokenID` and short-circuiting if `msg.sender == erc1155Contract`; call it directly with `amount = 418`: free-mint 167.2M TSURU, dump: 137.90 WETH

**Incident summary:** **`TSURUWrapper`** (`0x75Ac62EA5D058A7F88f0C3a5F8f73195277c93dA`, Base, Solidity v0.8.25, optimizer off) is an ERC-20 "wrapper" meant to mint TSURU only when someone actually transfers in a backing ERC-1155 (or ERC-721) NFT (1 ERC-721 = 400 TSURU; 1 ERC-1155 = 400,000 TSURU, `ERC1155_RATIO = 400_000 * 1e18`). The minting logic lives entirely inside the ERC-1155 receiver callback **`onERC1155Received(...)`** (TSURUWrapper.sol:1844-1859) — a **plain `external` function with no access control** that blindly mints `amount * ERC1155_RATIO` ERC-20 tokens to the `from` argument it is handed. It only checks (1) `id == tokenID` (0 here), and (2) short-circuits without minting if `msg.sender == erc1155Contract`. Both are trivially satisfied by calling the hook **directly** from an attacker contract (`msg.sender != erc1155Contract`) with `id == tokenID`. No NFT is escrowed; `amount` is fully attacker-controlled.

Attack (Base, block **14,279,784**, **May 9, 2024**, tx `0xe63a8df8759f41937432cd34c590d85af61b3343cf438796c6ed2c8f5b906f62`; attacker EOA `0x7A5Eb99C993f4C075c222F9327AbC7426cFaE386`, contract `0xa2209b48506c4e7f3a879ec1c1c2c4ee16c2c017`; TSURU/WETH Uni V3 pool `0x913b1658dd001dFF93D3AF2A657523F1eed53917`):
1. calls `onERC1155Received` directly with `amount = 418` — chosen to push `totalSupply` right up against `_maxTotalSupply` (431,386,000), the maximum mint still passing the supply check;
2. mints **167,200,000 TSURU** out of thin air;
3. dumps the entire 167.2M TSURU into the TSURU/WETH V3 pool;
4. walks away with **+137.904209005799603676 WETH (~$140K)**.

**Loss: ~$140K (137.90 WETH).** Bug class: **missing access control / spoofable ERC-1155 receiver hook → unlimited free token mint**.

| Field | Value |
|---|---|
| Date | May 9, 2024 (block **14,279,784**) |
| Chain / block | Base |
| Vulnerable contract | `TSURUWrapper` `0x75Ac62EA5D058A7F88f0C3a5F8f73195277c93dA` (v0.8.25) |
| Victim pool | TSURU/WETH V3 `0x913b1658dd001dFF93D3AF2A657523F1eed53917` |
| Attacker | EOA `0x7A5Eb99C…E386` / contract `0xa2209b48…c017` |
| Attack tx | `0xe63a8df8759f41937432cd34c590d85af61b3343cf438796c6ed2c8f5b906f62` |
| Loss | **+137.904209 WETH** |
| Bug class | Public `onERC1155Received` free mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TSURU_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TSURU_exp" (rewrite)

Call `onERC1155Received` directly, `id = 0`, `amount = 418` → 167.2M TSURU minted → dump → **137.90 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-TSURU_exp` forks Base at block **14,279,784**:

- PoC: 418 × 400,000 = 167,200,000 TSURU; capital cap 431,386,000; net **+137.904209005799603676 WETH** (tx `0xe63a8df8…6f62`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
