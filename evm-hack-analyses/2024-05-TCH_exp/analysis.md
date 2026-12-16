# 2024-05 — TCH (BSC): `burnToken()` deletes 0.4% of the pair's TCH and `sync()`s against an ECDSA signature whose replay guard keys on **`keccak256(signature)`** — `splitSignature()` normalizes `v < 27`, so flipping `v` 27/28 → 0/1 yields the **same signer** with a different hashed signature: replay 34 harvested signatures to shrink the TCH reserve and dump: +18,589.29 BUSDT

**Incident summary:** **`TCHtoken`** (`0x5d78CFc8732fd328015C9B73699dE9556EF06E8E`, BSC, Solidity v0.8.18, optimizer off; 100M supply) overrides transfer/balanceOf with its own `balances` mapping (tch.sol:1442-1476) and offers an off-chain-authorized **`burnToken(amount, nonce, signature)`** (tch.sol:1605-1615): an `authorizedSigner` (`0x8b3d602fc36b40010693BC4f676f38297b49c547`, line 1457) signs `keccak256(abi.encodePacked(address(this), amount, nonce))`; anyone holding it burns `0.4%` of the pool's TCH balance and calls `pair.sync()`. The replay guard keys uniqueness on **`keccak256(signature)`** — the raw signature bytes — *not* on the `nonce`. And the scheme is **malleable**: `splitSignature()` does `if (v < 27) v += 27` (line 1632), so for any used signature ending in `v = 0x1b/0x1c` the attacker rewrites the last byte to `0x00/0x01`: the recovered signer is **identical** (normalized back), but `keccak256(tamperedSig)` is **different**, so `usedSignatures[...]` sees it as fresh.

Attack (BSC, block **38,776,239**, **May 16, 2024**, tx `0xa94338d8aa312ed4b97b2a4dcb27f632b1ade6f3abec667e3bf9f002a75dabe0`; attacker EOA `0xb9596d6e53d81981b9f06ca2ca6d3e422232d575`, contract `0x258850ec735f6532fe34fe24ef9628992a9b7e84`; BUSDT/TCH pair `0xb7F1FFf722e68A6Fc44980f5D48d6d3Dbc1fe9cF`; flash 2,500,000 BUSDT from Pancake V3 BUSDT/USDC pool `0x4f31Fa980a675570939B737Ebdde0471a4Be40Eb`):
1. **flash-loans 2,500,000 BUSDT**;
2. **buys TCH** with ~2.5M BUSDT, pushing the pool to 2,671,767 BUSDT / 53,805 TCH; attacker holds **780,660 TCH**;
3. **replays 34 tampered burns** (v byte rewritten) — each deletes 0.4% of the pool's TCH and `sync()`s, dragging the TCH reserve 53,805 → 46,950 while BUSDT stays flat, repricing TCH far higher;
4. **sells the 780,660 TCH** back for 2,519,839 BUSDT;
5. repays the flash (2,500,000 + 1,250 fee): net **+18,589.29 BUSDT**.

**Loss: ~18,589 USDT.** Bug class: **ECDSA signature-replay (malleable `keccak256(signature)` nonce) → repeated permissionless pool-reserve burn breaking the AMM constant-product invariant**.

| Field | Value |
|---|---|
| Date | May 16, 2024 (block **38,776,239**) |
| Chain / block | BSC |
| Vulnerable contract | `TCHtoken` `0x5d78CFc8732fd328015C9B73699dE9556EF06E8E` (v0.8.18) |
| Victim pool | BUSDT/TCH pair `0xb7F1FFf722e68A6Fc44980f5D48d6d3Dbc1fe9cF` |
| Flash source | Pancake V3 BUSDT/USDC `0x4f31Fa980a675570939B737Ebdde0471a4Be40Eb` |
| Attacker | EOA `0xb9596d6e…d575` / contract `0x258850ec…7e84` |
| Attack tx | `0xa94338d8aa312ed4b97b2a4dcb27f632b1ade6f3abec667e3bf9f002a75dabe0` |
| Loss | **+18,589.29 BUSDT** |
| Bug class | Malleable signature replay + pool burn |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TCH_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TCH_exp" (rewrite)

Flash 2.5M BUSDT → buy 780,660 TCH → replay 34 v-tampered burns shrinking pair reserve → dump → **+18,589 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-TCH_exp` forks BSC at block **38,776,239**:

- PoC: 34 replays; pool TCH 53,805 → 46,950; net **+18,589.29 BUSDT** (tx `0xa94338d8…abe0`).
- Registry notes: classes `vuln/auth/signature-replay · vuln/auth/signature-malleability · vuln/oracle/price-manipulation`.
