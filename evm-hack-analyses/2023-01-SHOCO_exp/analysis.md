# 2023-01 — SHOCO: public `deliver()` deflates `_rTotal` without touching the pair's cached reserve — the pair's `SHOCO.balanceOf` inflates ~100,000×, so selling the phantom difference `balanceOf(pair) − reserve0` drains nearly the entire 50.704 WETH side (4.3018 WETH net)

**Incident summary:** **`Shoco`** ("Shiba Chocolate", `0x31A4F372AA891B46bA44dC64Be1d8947c889E9c6`, Solidity v0.6.12+commit.27d51765, optimizer 40 runs) is a "reflective" ERC20 maintaining a true supply `_tTotal` (1,000,000 SHOCO, 9 decimals) and a reflection supply `_rTotal`; each holder's balance is `tokenFromReflection(_rOwned[holder])`, i.e. reflections divided by the rate `_rTotal / _tTotal`. The contract exposes a public, permissionless **`deliver(tAmount)`** which subtracts reflections from the caller and shrinks `_rTotal`; the rate goes *down*, so every other holder's same `_rOwned` converts to a **larger** `tAmount` — calling `deliver` **inflates everyone else's effective balance**. The SHOCO/WETH Uniswap V2 pair `0x806b6C6819b1f62Ca4B66658b669f0A98e385D18` is one such holder; its `reserve0` is only re-synced inside `swap()`/`mint()`/`burn()`/`sync()` — `deliver()` does **not** touch it — so after `deliver()` the pair's stored SHOCO `reserve0` is stale and tiny while its actual `SHOCO.balanceOf(pair)` has ballooned.

Attack (Ethereum mainnet, block **16,440,978**, 19 Jan 2023, tx `0x2e832f044b4a0a0b8d38166fe4d781ab330b05b9efa9e72a7a0895f1b984084b`; original attacker EOA `0x14d8ada7a0ba91f59dc0cb97c8f44f1d177c2195`, frontrunner `0xe71aca93c0e0721f8250d2d0e4f883aa1c020361`, original contract `0x15d684b4ecdc0ece8bc9aec6bce3398a9a4c7611`, PoC `SHOCOAttacker` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`): buy SHOCO, call `deliver()` to inflate the pair's effective SHOCO balance **~100,000×**, then sell the phantom difference `SHOCO.balanceOf(pair) − reserve0` back to the pair — `swap()` re-prices against the now-huge balance and hands out nearly the entire WETH reserve. PoC spends **46.402 WETH**, gets **50.704 WETH** out, netting **4.3018 WETH**.

**Loss: ~4.30 ETH — 4.301834963160736116 WETH drained from the SHOCO/WETH pair.** Bug class: **reflection-token accounting — public `deliver()` deflates `_rTotal`, inflating every reflected holder's effective balance (including the AMM pair's) without `sync()`**. Same family as the January-2023 reflection-token drains (the attacker even frontruns itself between two MEV bots).

| Field | Value |
|---|---|
| Date | Jan 19, 2023 (block **16,440,978**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Shoco` `0x31A4F372AA891B46bA44dC64Be1d8947c889E9c6` (v0.6.12, opt 40) |
| Victim pool | SHOCO/WETH Uniswap V2 pair `0x806b6C6819b1f62Ca4B66658b669f0A98e385D18` |
| Attacker EOAs | `0x14d8ada7a0ba91f59dc0cb97c8f44f1d177c2195` (original), `0xe71aca93c0e0721f8250d2d0e4f883aa1c020361` (frontrunner) |
| Attacker contract | `0x15d684b4ecdc0ece8bc9aec6bce3398a9a4c7611` (original); PoC `SHOCOAttacker` |
| Attack tx | `0x2e832f044b4a0a0b8d38166fe4d781ab330b05b9efa9e72a7a0895f1b984084b` |
| Loss | **4.301835 WETH** |
| Bug class | Reflection `deliver()` inflates pair effective balance without `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SHOCO_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SHOCO_exp" (rewrite)

`Shoco` keeps `_tTotal`/`_rTotal`; `balanceOf = _rOwned / rate`. Public `deliver(tAmount)` shrinks `_rTotal` (raising the rate) so every other holder's equivalent balance grows — the Uniswap pair included, whose `reserve0` is only synced inside `swap/mint/burn/sync`.

Buy SHOCO → `deliver()` inflates pair's effective balance ~100,000× → sell `balanceOf(pair) − reserve0` back → `swap()` pays nearly all WETH. 46.402 WETH in, 50.704 WETH out → **+4.3018 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-SHOCO_exp` forks Ethereum at block **16,440,978**:

- PoC: buy SHOCO → `deliver()` → pair effective balance ×100,000 → sell phantom difference → **4.301834963160736116 WETH** (tx `0x2e832f04…084b`).
- Registry notes: Shoco v0.6.12 optimizer 40; classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition`.
