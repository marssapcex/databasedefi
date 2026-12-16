# 2023-05 — DEI Stablecoin: `burnFrom(account, amount)` writes a **fresh max allowance for the caller** instead of consuming one — `burnFrom(pair, 0)` grants unlimited DEI over the DEI/USDC pair; `transferFrom` leaves 1 wei, `sync()` re-prices reserves, swap out the 5,047,470.47 USDC side

**Incident summary:** **DEI** (`DEIStablecoin` proxy `0xDE1E704dae0B4051e80DAbB26ab6ad6c12262DA0`, impl `0x7a6f1217c97de6ae9bf7bc2b526c72a0fb8c4093`) is Deus Finance's (already depegged) stablecoin. Its `burnFrom(account, amount)` was supposed to **consume** the caller's allowance over `account`; instead it **wrote a fresh near-infinite allowance for the caller** over `account`'s balance. Anyone could call `DEI.burnFrom(victim, 0)` and gain `allowance[victim][attacker] = type(uint256).max`.

Attack (Arbitrum, block **87,626,024**, **6 May 2023**, tx `0xb1141785b7b94eb37c39c37f0272744c6e79ca1517529fec3f4af59d4c3c37ef`; victim DEI/USDC Solidly-style stable pair `0x7DC406b9B904a52D10E19E848521BbA2dE74888b`, Pair Solidity v0.8.13 opt 10 runs):
1. **`burnFrom(pair, 0)`** → grants the attacker `allowance[pair][attacker] = MAX`;
2. `transferFrom(pair, attacker, pairDeiBalance − 1)` → pulls **4,602,837.09 DEI** out, leaving **1 wei**;
3. **`pair.sync()`** → the pair re-reads its (now-empty) DEI balance and rewrites reserves to **(1 wei DEI, 5,047,470.47 USDC)**;
4. transfers the DEI back, then **`pair.swap(0, 5_047_470_472_572, attacker, "")`** → gets **5,047,470.472572 USDC**, emptying the USDC side to 1 wei.

The trade is "valid" on the curve because the recorded DEI reserve is 1 wei while the actual DEI balance is the returned full amount — `k` passes while the attacker takes the entire USDC reserve.

**Loss: 5,047,470.472572 USDC (~$5.05M) from this pair (one of several pools hit; total ≈$6.5M).** Bug class: **broken access control in ERC20 `burnFrom` — allowance granted *to* the caller instead of consumed *from* it**.

| Field | Value |
|---|---|
| Date | May 6, 2023 (fork block **87,626,024**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `DEIStablecoin` proxy `0xDE1E704dae0B4051e80DAbB26ab6ad6c12262DA0` (impl `0x7a6f1217…4093`) |
| Victim pool | DEI/USDC pair `0x7DC406b9B904a52D10E19E848521BbA2dE74888b` (Pair v0.8.13 opt 10) |
| Tokens | DEI (18 dec), USDC `0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8` (6 dec) |
| Attack tx | `0xb1141785b7b94eb37c39c37f0272744c6e79ca1517529fec3f4af59d4c3c37ef` |
| Loss | **5,047,470.47 USDC (~$5.05M; ≈$6.5M total)** |
| Bug class | `burnFrom` grants caller infinite allowance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DEI_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DEI_exp" (rewrite)

`burnFrom(account, amount)` sets `allowance[account][msg.sender] = max`. Call it on the DEI/USDC pair, `transferFrom` 4,602,837.09 DEI leaving 1 wei, `sync()` → reserves (1 wei DEI, 5.047M USDC), send DEI back, `swap` out **5,047,470.47 USDC**. Analysis credit: @eugenioclrc.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-DEI_exp` forks Arbitrum at block **87,626,024**:

- PoC: `burnFrom(pair, 0)` → `transferFrom` → `sync()` → `swap` → **5,047,470.472572 USDC** (tx `0xb1141785…37ef`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition`.
