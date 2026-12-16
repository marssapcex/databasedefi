# 2023-12 — DominoTT (thirdweb TokenERC20): `multicall` delegatecalls the token with attacker calldata while `msg.sender` is still the trusted **Forwarder** — ERC-2771 `_msgSender()` reads the **last 20 bytes** of calldata, so a payload ending in the **pool's address** makes `burn()` destroy 1,970,000 DominoTT owned by the AMM pair; `sync()` the shrunken reserve and dump: +4.84 WBNB

**Incident summary:** "DominoTT" is a **thirdweb `TokenERC20`** (`0x0DaBDC92aF35615443412A336344c591FaEd3f90`, Solidity v0.8.12, opt 20) behind a minimal proxy — combining three features that compose into a hole: **`ERC20Burnable.burn(amount)`** destroys tokens from `_msgSender()`; **`ERC2771Context._msgSender()`** reads the **last 20 bytes of calldata** as the real sender when `msg.sender` is a trusted forwarder (`0x7C4717039B89d5859c4Fbb85EDB19A6E2ce61171`, v0.8.12, opt 300); and **`Multicall.multicall(bytes[] data)`** **delegatecalls the token itself** with attacker-chosen calldata.

Attack (BSC, block **34,141,660**, **2023-12-07**, tx `0x1ee617cd739b1afcc673a180e60b9a32ad3ba856226a68e8748d58fcccc877a8`; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`, contract `0xaed80b8a821607981e5e58b7a753a3336c0bfd6f`; DominoTT/WBNB pair `0x4f34b914D687195A73318ccC58D56D242b4dCcF6`; 0.5 WBNB DODO flash loan):
1. submits a meta-transaction through the **trusted Forwarder** whose payload is `multicall([ burn.selector ++ amount ++ POOL_ADDRESS ])`;
2. inside `multicall` the inner `burn` runs by `delegatecall`, so `msg.sender` is still the Forwarder, while the calldata is the attacker's burn payload whose **last 20 bytes are the pool's address** → `_msgSender()` returns the **pool**, and `burn` destroys **1,970,000 DominoTT held by the AMM pair** — tokens the attacker never owned;
3. sandwich: buys DominoTT cheap, burns ~99% of the pool's DominoTT out of existence, `sync()` makes the shrunken balance the official reserve, then sells the bought DominoTT into the degenerate pool to drain WBNB → **+4.8445 WBNB** (~5 WBNB drained).

**Loss: ~4.84 WBNB net.** Bug class: **access-control bypass via ERC-2771 meta-transaction `_msgSender()` spoofing through `multicall` delegatecall → un-compensated burn of an AMM pair's reserve → broken `x·y=k` invariant**.

| Field | Value |
|---|---|
| Date | 2023-12-07 (block **34,141,660**) |
| Chain / block | BSC |
| Vulnerable contract | `TokenERC20` (DominoTT) `0x0DaBDC92aF35615443412A336344c591FaEd3f90` (v0.8.12) |
| Enabling contract | thirdweb `Forwarder` `0x7C4717039B89d5859c4Fbb85EDB19A6E2ce61171` |
| Victim pool | DominoTT/WBNB pair `0x4f34b914D687195A73318ccC58D56D242b4dCcF6` |
| Attacker | EOA `0x835b45d3…c502` / contract `0xaed80b8a…fd6f` |
| Attack tx | `0x1ee617cd739b1afcc673a180e60b9a32ad3ba856226a68e8748d58fcccc877a8` |
| Loss | **+4.8445 WBNB** |
| Bug class | ERC-2771 `_msgSender()` spoof via multicall |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DominoTT_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DominoTT_exp" (rewrite)

Forwarder meta-tx → `multicall(burn … ++ POOL)` → `_msgSender()` = pool → burn 1.97M DominoTT → `sync()` → dump → **+4.8445 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-DominoTT_exp` forks BSC at block **34,141,660**:

- PoC: 1,970,000 DominoTT burned from the pair; 0.5 WBNB flash; net **+4.8445 WBNB** (tx `0x1ee617cd…77a8`).
- Registry notes: classes `vuln/access-control/broken-logic · vuln/access-control/missing-auth`.
