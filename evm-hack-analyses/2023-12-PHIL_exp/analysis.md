# 2023-12 — PHIL (PhilC): a **public, parameterless `simpleToken()`** mints the entire 120,000,000 PHIL supply to `msg.sender` with no access control and no one-time guard — sell just 21,000 of them into the PancakeV3 PHIL/WBNB pool (which held 2.1708 WBNB) → 2.0987 WBNB out

**Incident summary:** **`PHIL`** (token name `PhilC`, symbol `PHIL`, 18 decimals, `0x4308D314096878D3bf16C9d8DB86101F70BBebF1`, **unverified**, legacy 0.5.x-era bytecode) exposes a **public, parameter-less function `simpleToken()`** that mints the entire initial token supply — **120,000,000 PHIL** (`1.2e26`) — directly to `msg.sender`, with **no access control, no one-time guard, and no supply-cap check**. Anyone can call it and receive 120M freshly minted tokens for the price of gas; those tokens are real ERC-20 PHIL the pool will price and pay out against.

Attack (BSC, block **34,345,320**, **Thu Dec 14, 2023 11:04 UTC**, tx `0x20ecd8310a2cc7f7774aa5a045c8a99ad84a8451d6650f24e0911e9f4355b13a`; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`; pool: PHIL/WBNB PancakeV3 0.05% `0xb8b408A6BD3E43FCDE7D7AbC381ef10bcCcd5349`):
1. calls `PHIL.simpleToken()` → **120,000,000 PHIL** from `address(0)`;
2. sells just **21,000 PHIL** into the pool;
3. the pool, which held only **2.1708 WBNB**, pays out **2.098651734690958892 WBNB** — ~96.7% of its WBNB liquidity (remaining 0.0721); the ~119.98M PHIL still held is pure optionality on repeating the dump.

**Loss: ~2.0987 WBNB (~$510).** Bug class: **missing access control on a public minting function (free, unlimited token issuance)**.

| Field | Value |
|---|---|
| Date | Dec 14, 2023 (block **34,345,320**) |
| Chain / block | BSC |
| Vulnerable contract | `PHIL` `0x4308D314096878D3bf16C9d8DB86101F70BBebF1` (unverified) — `simpleToken()` |
| Victim pool | PHIL/WBNB PancakeV3 0.05% `0xb8b408A6BD3E43FCDE7D7AbC381ef10bcCcd5349` |
| Attacker | EOA `0x835b45d3…c502` |
| Attack tx | `0x20ecd8310a2cc7f7774aa5a045c8a99ad84a8451d6650f24e0911e9f4355b13a` |
| Loss | **+2.0987 WBNB (~$510)** |
| Bug class | Public `simpleToken()` mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PHIL_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "PHIL_exp" (rewrite)

`simpleToken()` mints 120M PHIL → sell 21,000 → **2.0987 WBNB** drained.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-PHIL_exp` forks BSC at block **34,345,320**:

- PoC: pool WBNB 2.1708 → 0.0721; attacker **2.098651734690958892 WBNB** (tx `0x20ecd831…b13a`).
- Registry notes: classes `vuln/access-control/missing-auth`.
