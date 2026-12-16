# 2022-10 — UERII token: `mint()` is public and mints 1e17 raw units (100 billion tokens, 6 decimals) to `msg.sender` — calling it once doubles supply and dumps the copy for 1.8552 WETH

**Incident summary:** The **UERII** token (`Token` `0x418C24191aE947A78C99fDc0e45a1f96Afb254BE`, Solidity v0.8.7, optimizer off) is a near-vanilla OpenZeppelin ERC20 with **6 decimals** and only three additions by the project author: a constructor minting `100000000000000000` (1e17 raw = 100B UERII at 6 decimals) to the deployer, a `decimals()` override to 6, and a **`mint()` "helper" that is completely public and has no access control** — anyone can call it, and each call mints a hard-coded **`100000000000000000` raw units (1e17) to `msg.sender`**. That single call mints **100,000,000,000 UERII (100 billion tokens)** — equal to the *entire* legitimate supply minted at construction.

On **17 October 2022** (Ethereum block **15,767,837**, tx `0xf4a3d0e01bbca6c114954d4a49503fc94dfdbc864bded5530b51a207640d86b5`) attacker EOA `0xcc1A341D0F2a06Eaba436935399793F05C2bbE92` (contract `0xFD4DcCD754EAaA8C9196998c5Bb06A56dF6a1D95`):
1. **calls `UERII.mint()`** — receiving 1e17 raw UERII (100B tokens) out of thin air, instantly **doubling total supply** from 1e17 → 2e17;
2. **dumps the minted UERII** into the thin **UERII/USDC Uniswap V3 pool** `0x5FFaf1B4Da96D6Cfd4045035A94A924fC39631dC`, receiving **2,447.24 USDC**;
3. **swaps the USDC for WETH** via the USDC/WETH V3 pool `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640`, receiving **1.8552 WETH**.

Starting WETH balance: 0. Ending: **1.8552 WETH** — a single transaction, no capital needed: the attacker mints the inventory it sells. **Loss: ~$2,500 (1.8552 WETH; header records "~2.5K USDC").** Bug class: **missing access control on a token mint function (privilege escalation → unlimited inflation)**.

| Field | Value |
|---|---|
| Date | 17 October 2022 (fork block **15,767,837**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Token` (UERII) `0x418C24191aE947A78C99fDc0e45a1f96Afb254BE` (v0.8.7, optimizer off) — public `mint()` |
| Victim pool | UERII/USDC Uniswap V3 pair `0x5FFaf1B4Da96D6Cfd4045035A94A924fC39631dC` → USDC/WETH `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640` |
| Attacker | EOA `0xcc1A341D0F2a06Eaba436935399793F05C2bbE92`; contract `0xFD4DcCD754EAaA8C9196998c5Bb06A56dF6a1D95` |
| Attack tx | `0xf4a3d0e01bbca6c114954d4a49503fc94dfdbc864bded5530b51a207640d86b5` |
| Loss | **~$2,500** — 1.8552 WETH (via 2,447.24 USDC) |
| Bug class | Missing access control on a token mint function (unlimited inflation) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Uerii_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Uerii_exp" (rewrite)

The UERII token exposes a **`mint()` function that is completely public and has no access control**: anyone can call it, and each call mints a hard-coded `100000000000000000` raw units (1e17) to `msg.sender`. Because the token uses **6 decimals**, that single call mints **100,000,000,000 UERII (100 billion tokens)** — equal to the entire legitimate supply the deployer minted at construction.

1. **Call `UERII.mint()`** — receive 1e17 raw UERII (100B tokens) out of thin air, instantly doubling total supply from 1e17 → 2e17.
2. **Dump the minted UERII** into the thin UERII/USDC Uniswap V3 pool, receiving **2,447.24 USDC**.
3. **Swap the USDC for WETH** via the USDC/WETH V3 pool, receiving **1.8552 WETH**.

Starting WETH balance: 0; ending: 1.8552 WETH. The whole thing is a single transaction needing no capital.

**Background.** `Token` is a near-vanilla OpenZeppelin ERC20; everything else (`_transfer`, `_mint`, `approve`, `transferFrom`) is stock OZ v4.x. The vulnerability lives entirely in the four lines of `mint()`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-Uerii_exp` forks Ethereum at block **15,767,837**:

- PoC: `UERII.mint()` → 1e17 raw (100B UERII) → dump into UERII/USDC V3 `0x5FFa…31dC` → 2,447.24 USDC → USDC/WETH V3 `0x88e6…5640` → **1.8552 WETH** (tx `0xf4a3d0e0…86b5`).
- Registry notes: Solidity v0.8.7, optimizer off; bug class "missing access control on a token mint function (privilege escalation → unlimited inflation)".
