# 2024-12 — Pledge (BSC): the helper `swapTokenU(uint256 amount, address _target)` is **`public` with no access control, hard-codes `amountOutMin = 0`, and sends the swap output to an arbitrary `_target`** — it approves PancakeRouter for the contract's MFT and swaps to USDT on your behalf: 14,994.30 USDT

**Incident summary:** **`Pledge`** (`0x061944c0f3c2d7DABafB50813Efb05c4e0c952e1`, BSC, Solidity v0.8.26, optimizer 200) is a staking/referral ("pledge") front-end contract holding a large balance of **MFT** (`0x4E5A19335017D69C986065B21e9dfE7965f84413`). To convert its MFT holdings into USDT it exposes **`swapTokenU(uint256 amount, address _target)`** (Pledge.sol:1510-1522) — **`public`, no access control, hard-codes `amountOutMin = 0`, and routes the swap output to an arbitrary `_target`** passed by the caller: it approves PancakeRouter for the contract's MFT and swaps `amount` MFT → USDT (BSC-USD `0x55d398326f99059fF775485246999027B3197955`) through the MFT/USDT pair `0x8b98e36dFF7E5aD41b304FFF2aCf1D3D2368384A`, delivering the USDT to whatever address the caller names.

Attack (BSC, block **44,555,337**, **December 2024**, tx `0x63ac9bc4e53dbcfaac3a65cb90917531cfdb1c79c0a334dda3f06e42373ff3a0`; attacker EOA `0x59367b057055fd5d38ab9c5f0927f45dc2637390`, contract `0x4aa0548019bfecd343179d054b1c7fa63e1e0b6c`):
1. calls `swapTokenU(amount, attacker)` — the contract swaps its own **MFT** (held 989,644,233.34 MFT) for USDT and sends it to the attacker;
2. net **+14,994.30 USDT (~$15K)**.

**Loss: ~$15K.** Bug class: **missing access control on an asset-spending function (arbitrary recipient)**.

| Field | Value |
|---|---|
| Date | December 2024 (block **44,555,337**) |
| Chain / block | BSC |
| Vulnerable contract | `Pledge` `0x061944c0f3c2d7DABafB50813Efb05c4e0c952e1` (v0.8.26) |
| Tokens | MFT `0x4E5A19335017D69C986065B21e9dfE7965f84413` → USDT `0x55d39832…7955` |
| Victim pool | MFT/USDT pair `0x8b98e36dFF7E5aD41b304FFF2aCf1D3D2368384A` |
| Attacker | EOA `0x59367b05…7390` / contract `0x4aa05480…0b6c` |
| Attack tx | `0x63ac9bc4e53dbcfaac3a65cb90917531cfdb1c79c0a334dda3f06e42373ff3a0` |
| Loss | **+14,994.30 USDT (~$15K)** |
| Bug class | Permissionless `swapTokenU` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Pledge_exp* reproduction, 2024-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Pledge_exp" (rewrite)

Call `swapTokenU(amount, attacker)` → contract swaps its MFT for USDT → sent to attacker.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-Pledge_exp` forks BSC at block **44,555,337**:

- PoC: contract holds 989,644,233.34 MFT; **+14,994.30 USDT** (tx `0x63ac9bc4…f3a0`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/slippage`.
