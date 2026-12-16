# 2023-01 — BEVO: public `deliver()` shrinks `_rTotal`, inflating the reflective pair's reported BEVO balance from 2.298 to 6.844 — `skim()` sweeps the phantom excess and dumps it back for 337 WBNB (144 BNB net)

**Incident summary:** **BEVO** (`CoinToken` `0xc6Cb12df4520B7Bf83f64C79c585b8462e18B6Aa`, Solidity v0.8.2, optimizer 200 runs) is a "reflective" (rebasing-fee) ERC20 with two ledgers: a *real* balance and a much larger *reflection* balance (`_rOwned`, scaled by `_rTotal` / `_tTotal`). A holder's displayed balance is `rOwned / rate`, where `rate = rSupply / tSupply`. The public **`deliver(tAmount)`** lets any non-excluded holder "donate" tokens to all other holders: it burns the caller's reflections and **shrinks `_rTotal`** without touching anyone else's `_rOwned` — so every remaining holder's displayed balance is inflated, **including the PancakeSwap pair's**, because the pair is a normal non-excluded reflection holder (`balanceOf` = `tokenFromReflection(_rOwned[pair])`). `deliver()` moves no BEVO, yet makes the pair's reported balance balloon; the attacker then calls `pair.skim(attacker)` to transfer the phantom excess out and dumps it back into the pair for the WBNB side.

Attack (BSC, block **25,230,702**, Jan 2023, tx `0xb97502d3976322714c828a890857e776f25c79f187a32e2d548dda1c315d2a7d`; flash from WBNB/USDC pair `0xd99c7F6C65857AC913a8f880A4cb84032AB2FC5b`; attacker EOAs `0xd3455773c44bf0809e2aeff140e029c632985c50` frontrunner / `0x68fa774685154d3d22dec195bc77d53f0261f9fd` original; attack contract `0xbec576e2e3552f9a1751db6a4f02e224ce216ac1`), all inside the `pancakeCall` callback:
1. **flash-borrows 192.5 WBNB** from the WBNB/USDC pair;
2. **buys BEVO** with it — the BEVO/WBNB pair `0xA6eB184a4b8881C0a4F7F12bBF682FD31De7a633` sends ≈ **3,028 BEVO** to the attacker;
3. **`deliver(3,028 BEVO)`** — the pair's reported BEVO balance jumps from ≈2.298 to **6.844 BEVO** (phantom +4,545,405,196,244,238,242 wei);
4. **`pair.skim(attacker)`** — sweeps the entire phantom excess into the attacker's wallet;
5. **`deliver(excess)` again**, then **`swap(337 WBNB out)`** — sells the skimmed BEVO back for **337 WBNB**; repays the loan, net **+144 BNB (~$40K)**.

**Loss: 144 BNB (~$40K).** Bug class: **reflective-token `deliver()` inflates the AMM pair's apparent balance above its cached reserve → `skim()` phantom excess → dump for WBNB**.

| Field | Value |
|---|---|
| Date | Jan 2023 (block **25,230,702**) |
| Chain / block | BSC |
| Vulnerable contract | BEVO `CoinToken` `0xc6Cb12df4520B7Bf83f64C79c585b8462e18B6Aa` (v0.8.2, opt 200) — `deliver()` |
| Victim pool | BEVO/WBNB pair `0xA6eB184a4b8881C0a4F7F12bBF682FD31De7a633` |
| Attacker EOAs | `0xd3455773c44bf0809e2aeff140e029c632985c50` (frontrunner), `0x68fa774685154d3d22dec195bc77d53f0261f9fd` (original) |
| Attacker contract | `0xbec576e2e3552f9a1751db6a4f02e224ce216ac1` |
| Flash source | WBNB/USDC pair `0xd99c7F6C65857AC913a8f880A4cb84032AB2FC5b` (192.5 WBNB) |
| Attack tx | `0xb97502d3976322714c828a890857e776f25c79f187a32e2d548dda1c315d2a7d` |
| Loss | **144 BNB (~$40K)** |
| Bug class | Reflective-token `deliver()` inflates pair balance → `skim()` phantom excess |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BEVO_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BEVO_exp" (rewrite)

`BEVO` keeps real and reflection ledgers; displayed balance = `rOwned / rate`, `rate = rSupply/tSupply`. `deliver(tAmount)` burns the caller's reflections and shrinks `_rTotal` without touching others' `_rOwned`, inflating everyone's displayed balance — including the pair, a non-excluded holder. `deliver()` moves no token; `skim()` then extracts the phantom excess.

1. Flash-borrow 192.5 WBNB from the WBNB/USDC pair.
2. Buy BEVO → ≈3,028 BEVO; pair reported balance 2.298 → 6.844 BEVO.
3. `pair.skim(attacker)` sweeps 4,545,405,196,244,238,242 wei phantom BEVO.
4. `deliver(excess)` again, then `swap` out **337 WBNB**; net **+144 BNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-BEVO_exp` forks BSC at block **25,230,702**:

- PoC: 192.5 WBNB flash → buy 3,028 BEVO → `deliver()` → pair balance 2.298 → 6.844 → `skim()` 4,545.4e18 phantom → `deliver` → 337 WBNB out → **+144 BNB** (tx `0xb97502d3…a7d`).
- Registry notes: `CoinToken` v0.8.2 optimizer 200; classes `vuln/logic/incorrect-state-transition · vuln/defi/slippage`.
