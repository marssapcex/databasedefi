# 2024-02 — ADC `MainPool`: `calcStepIncome(pid, value, dividendAccount)` is **external with no access control** and writes arbitrary `value_` straight into the player's `stepIncome` accumulator — `withdraw()` then pays that fabricated income as real ETH: buyADC 3 ETH, joinGame 15 ETH, `calcStepIncome(529, 36.1e18, 100)`, withdraw: 18 ETH in → 36.1 ETH out, +18.1 ETH

**Incident summary:** ADC is a "join-the-game-to-earn" Ponzi-style dApp on Ethereum: users buy **ADC** through `Ticket.buyADC()` (`0xaE2C7af5fc2dDF45e6250a4C5495e61afC7AcF50`), then deposit ETH in `MainPool.joinGame(parentAddr)` (`0xdE46fcF6aB7559E4355b8eE3D7fBa0f2730CDdd8`, Solidity v0.5.7, opt off) to become a *player*; players earn "step income" (dividends) over time that they later `withdraw()`. The flaw: **`MainPool.calcStepIncome(uint256 pid_, uint256 value_, uint8 dividendAccount_)` is `external` with no access control whatsoever** — anyone can call it and pass an arbitrary `value_`, which it writes straight into the player's `stepIncome` accumulator; `withdraw()` then treats the fabricated accumulator as real credited income and sends the ETH. ADC token `0xD357e4940b34Eb1406ef6A1Af53954e641273a3B` (with `distroy()` burn-from and `ticketGet()` hooks).

Attack (Ethereum, block **19,138,640**, **Feb 2, 2024**, tx `0xcf834aff4de9992f5da9c443600dad9c6277a8a00de5007842fece51564992db`; attacker EOA `0x24a0c66f185874b251eb70bee2c2e35e39848419`, contract `0x2ffdce5f0c09a8ee3a568bc01f35894b2d77a6d6`):
1. `Ticket.buyADC{value: 3 ether}()` — mint 15,000 ADC entry ticket;
2. `MainPool.joinGame{value: 15 ether}()` — register as player **#529**;
3. `MainPool.calcStepIncome(529, 36.1e18, 100)` — **fabricate 36.1 ETH of "step income"**;
4. `MainPool.withdraw()` → **18 ETH in, 36.1 ETH out → +18.1 ETH** (~20 ETH per DeFiHackLabs tagging).

**Loss: ~18.1 ETH.** Bug class: **incorrect access control — public, unguarded accounting setter (`calcStepIncome`) credits a player with arbitrary income that `withdraw()` pays out as real ETH**.

| Field | Value |
|---|---|
| Date | Feb 2, 2024 (block **19,138,640**) |
| Chain / block | Ethereum |
| Vulnerable contract | `MainPool` `0xdE46fcF6aB7559E4355b8eE3D7fBa0f2730CDdd8` (v0.5.7) — `calcStepIncome` |
| Victim pool | `MainPool` ETH treasury |
| Ticket | `0xaE2C7af5fc2dDF45e6250a4C5495e61afC7AcF50`; ADC `0xD357e494…3a3B` |
| Attacker | EOA `0x24a0c66f…8419` / contract `0x2ffdce5f…a6d6` |
| Attack tx | `0xcf834aff4de9992f5da9c443600dad9c6277a8a00de5007842fece51564992db` |
| Loss | **+18.1 ETH** |
| Bug class | Public `calcStepIncome` setter |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ADC_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ADC_exp" (rewrite)

`buyADC` 3 ETH → `joinGame` 15 ETH → `calcStepIncome(529, 36.1e18, 100)` → `withdraw()` → **+18.1 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-ADC_exp` forks Ethereum at block **19,138,640**:

- PoC: 18.0 ETH in; 36.1 ETH out; net **+18.1** (tx `0xcf834aff…92db`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
