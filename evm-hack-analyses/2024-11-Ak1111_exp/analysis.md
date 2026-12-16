# 2024-11 — AkashaOFT (AK1111) (BSC): a look-alike **`nonblockingLzReceive1(uint16, address, uint256 _nonce, bytes)`** is `public`, has **no access control**, and treats its `_nonce` argument as the **mint amount** (`_creditTo` → `_mint`) — bypassing every LayerZero `msg.sender == lzEndpoint`/trustedRemote check: call it with the pair's reserve as amount and swap: 15,907.5 USDT

**Incident summary:** **`AkashaOFT`** (AK1111, `0xc3B1b45e5784A8efececfC0BE2E28247d3f49963`, BSC, Solidity v0.8.12, optimizer 200) is a LayerZero **OFT v1** token (chain: `AkashaOFT → OFT → OFTCore, ERC20`; `OFTCore → NonblockingLzApp → LzApp`) where new supply is normally minted **only** when a cross-chain message arrives through the LayerZero endpoint (`lzReceive` requires `msg.sender == lzEndpoint` and a matching `trustedRemote`; the public `nonblockingLzReceive` requires `msg.sender == address(this)`). The deployer bolted on an extra, look-alike function — **`nonblockingLzReceive1(uint16 _srcChainId, address _srcAddress, uint256 _nonce, bytes memory _payload)`** — that is `public`, overrides, and calls `_creditTo(_srcChainId, _srcAddress, _nonce)` where `_creditTo(_, to, amount)` → `_mint(to, amount)` (contracts_token_oft_v1_OFT.sol:26-33). It has **no access control** and treats its `_nonce` argument as the **mint amount**, bypassing all endpoint/trustedRemote checks.

Attack (BSC, block **44,280,828**, **Nov 24, 2024**, tx `0xc29c98da0c14f4ca436d38f8238f8da1c84c4b1ee6480c4b4facc4b81a013438`; attacker EOA `0xCe21C6e4fa557A9041FA98DFf59A4401Ef0a18aC`, contract `0xbFD7280B11466bc717EB0053A78675aed2C2E388`):
1. reads how much AK1111 the PancakeSwap V2 pair (`0x794ed5E8251C4A8D321CA263D9c0bC8Ecf5fA1FF`) holds — `reserve1` = 62,802.55 AK1111;
2. calls `nonblockingLzReceive1(0, attacker, 62802.55e18, "")` → mints **62,802.55 AK1111 for free**;
3. swaps the entire free mint into the pool for **15,907.5 USDT**, draining the USDT side (net **+15,907.4665**; incident reported ~$31.5K total) — no flash loan, no capital, one free mint + one swap.

**Loss: ~15,907.5 USDT in this tx (~$31.5K total).** Bug class: **missing access control → unrestricted `_mint` (free-mint backdoor in a LayerZero OFT)**.

| Field | Value |
|---|---|
| Date | Nov 24, 2024 (block **44,280,828**) |
| Chain / block | BSC |
| Vulnerable contract | `AkashaOFT` `0xc3B1b45e5784A8efececfC0BE2E28247d3f49963` (v0.8.12) |
| Victim pool | AK1111/USDT pair `0x794ed5E8251C4A8D321CA263D9c0bC8Ecf5fA1FF` |
| Attacker | EOA `0xCe21C6e4…18aC` / contract `0xbFD7280B…E388` |
| Attack tx | `0xc29c98da0c14f4ca436d38f8238f8da1c84c4b1ee6480c4b4facc4b81a013438` |
| Loss | **+15,907.5 USDT** |
| Bug class | Public `nonblockingLzReceive1` free mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Ak1111_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Ak1111_exp" (rewrite)

`nonblockingLzReceive1(0, attacker, 62802.55e18, "")` → `_mint` free supply → swap into USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-Ak1111_exp` forks BSC at block **44,280,828**:

- PoC: 62,802.55 AK1111 minted; **+15,907.4665 USDT** (tx `0xc29c98da…3438`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/bridge/missing-validation`.
