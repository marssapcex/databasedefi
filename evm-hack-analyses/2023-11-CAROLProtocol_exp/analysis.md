# 2023-11 — CAROL Protocol: `sell()` sends ETH to `msg.sender` **in the middle**, then reads the pool's `ethReserved` as the **denominator** of its LP-redemption formula — the `receive()` callback dumps CAROL to crash the reserve 3,410 → 57.7 WETH, exploding `liquidity` to ~73% of the protocol's LP (~59× over-redemption): 28.47 ETH

**Incident summary:** **`CAROLProtocol`** (`0x26fe408BbD7A490fEB056DA8e2D1e007938E5685`, Solidity v0.8.18, opt 200) is a yield/bond dapp over a Uni V2-style CAROL/WETH pair (`0x0C477c729816228AF3Cb4E014cbF9412aA080b86`) the protocol itself seeds. `sell()` does three things in order: (1) mints CAROL and **swaps it for ETH, sending that ETH straight to `msg.sender`** (lines 972-978) — handing control to the attacker mid-function; (2) **then** reads the pool's `ethReserved` and computes `liquidity = LP.totalSupply * ethAmount * (10000 + 1%) / 10000 / ethReserved` (982-987); (3) removes that much LP from the protocol's position and re-buys CAROL (994-1010). The flaw: in the `receive()` window the attacker **dumps a huge amount of CAROL into the very pool `sell()` is about to read**, crashing `ethReserved` from **3,410 WETH to 57.7 WETH**; because it is in the **denominator**, `liquidity` explodes to ~73% of the protocol's LP (~1.24% honestly, a ~59× over-redemption).

Attack (Base, fork at **7,246,080**, **30 November 2023**, attack tx `0xd962d397a7f8b3aadce1622e705b9e33b430e86e0d306d6fb8ccbc5957b4185c`, prepare tx `0x6462f5e358eb2c7769e6aa59ce43277be4799b297bc4c9503610443b9d56cc24`; attacker EOA `0x5aa27d556f898846b9bad32f0cdba5b1f8bc3144`, contract `0xc4566ae957ad8dde4768bdd28cdc3695e4780b2c`): flash-loans thousands of WETH to set up, triggers the reentrant reserve crash, captures the protocol's LP → final **28.471 ETH**, net **+28.401449 ETH (~$53K)** from a 0.07 ETH stake.

**Loss: ~$53K (28.40 ETH).** Bug class: **reentrancy — stale pool reserve read after an attacker-controlled mid-function ETH payout**.

| Field | Value |
|---|---|
| Date | Nov 30, 2023 (fork at **7,246,080**) |
| Chain / block | Base |
| Vulnerable contract | `CAROLProtocol` `0x26fe408BbD7A490fEB056DA8e2D1e007938E5685` (v0.8.18, opt 200) |
| Victim pool | CAROL/WETH pair `0x0C477c729816228AF3Cb4E014cbF9412aA080b86` |
| Attacker | EOA `0x5aa27d55…3144` / contract `0xc4566ae9…0b2c` |
| Attack tx | `0xd962d397a7f8b3aadce1622e705b9e33b430e86e0d306d6fb8ccbc5957b4185c` |
| Loss | **+28.401449 ETH (~$53K)** |
| Bug class | Mid-function ETH payout reentrancy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CAROLProtocol_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CAROLProtocol_exp" (rewrite)

`sell()` ETH payout → `receive()` dumps CAROL → ethReserved 3,410 → 57.7 → liquidity 59× → **+28.401449 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-CAROLProtocol_exp` forks Base at block **7,246,080**:

- PoC: 0.07 ETH stake → 28.471 ETH final; net **+28.401449 ETH** (tx `0xd962d397…185c`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations`.
