# 2023-06 — Cellframe Network: `LpMigration.migrate()` derives the new CELL amount from the **live new-pool ratio** `resoult = cell / eth` and `addLiquidity`s `resoult × token0` from its own pre-loaded balance — skew the pool to ~66,966: one 1.597 WBNB migration mints 107,000 CELL's worth of LP; 9×, burn, dump: +245.42 WBNB

**Incident summary:** **`LpMigration`** (`0xB4E47c13dB187D54839cd1E08422Af57E5348fc1`, Solidity v0.8.17, optimizer 200 runs) lets a holder swap **old** CELL/WBNB LP (`0x06155034f71811fe0D6568eA8bdF6EC12d04Bed2`) for **new** CELL/WBNB LP (`0x1c15f4E3fd885a34660829aE692918b4b9C1803d`; old CELL `0xf3E1449D…4346`, new CELL `0xd98438889Ae7364c7E2A3540547Fad042FB24642`, v0.8.4). For each position it: redeems the old LP → reads the **new pool's live reserves** and computes `resoult = cell / eth` → overwrites `token1 = resoult × token0` → `addLiquidity(WETH, CELL, token0, token1)` minting the new LP **to `msg.sender`** → refunds leftover WBNB. The new CELL amount is derived from the **instantaneous, manipulable spot reserves**, sourced from the contract's own balance which the attacker pre-loads.

Attack (BSC, block **28,708,273**, **1 June 2023 02:07:52 UTC**, tx `0x943c2a5f89bc0c17f3fe1520ec6215ed8c6b897ce7f22f1b207fea3f79ae09a6`; attacker EOA `0x2525c811ecf22fc5fcde03c67112d34e97da6079`, contract `0x1e2a251b29e84e1d6d762c78a9db5113f5ce7c48`; DODO `DPPOracle` 1,000 WBNB + Pancake V3 `flash` 500,000 new CELL):
1. **skews the new pool**: sells ~475,000 new CELL, collapsing the WBNB reserve 58.6 → 8.25 and ballooning CELL to ~552,609 → **`resoult ≈ 66,966`**;
2. each `migrate()` then deposits `66,966 × 1.597 WBNB ≈ 107,000` new CELL alongside 1.597 WBNB, minting an over-sized **377.713942 LP** per call;
3. repeats `migrate()` **9 times** (PoC loop; on-chain 8 landed before the 9th reverted), accumulating **3,399.43 LP**;
4. **burns** the LP for ~14.38 WBNB + ~963,003 new CELL, dumps CELL via V3/V2/BUSD routes; net **+245.42 WBNB** (0.1 → 245.52 WBNB, ≈$76K).

**Loss: ~$76K (+245.42 WBNB).** Bug class: **spot-price / reserve-ratio manipulation feeding an unguarded `addLiquidity` mint (flash-loan-amplified)**.

| Field | Value |
|---|---|
| Date | June 1, 2023 (block **28,708,273**) |
| Chain / block | BSC |
| Vulnerable contract | `LpMigration` `0xB4E47c13dB187D54839cd1E08422Af57E5348fc1` (v0.8.17, opt 200) |
| Victim pools | old CELL/WBNB `0x06155034…Bed2`; new CELL/WBNB `0x1c15f4E3…803d` |
| Tokens | old CELL `0xf3E1449D…4346`; new CELL `0xd98438889Ae7364c7E2A3540547Fad042FB24642` (v0.8.4) |
| Attacker | EOA `0x2525c811…6079` / contract `0x1e2a251b…7c48` |
| Attack tx | `0x943c2a5f89bc0c17f3fe1520ec6215ed8c6b897ce7f22f1b207fea3f79ae09a6` |
| Loss | **+245.42 WBNB (~$76K)** |
| Bug class | Reserve-ratio manipulation in `migrate()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Cellframe_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Cellframe_exp" (rewrite)

`resoult = cell/eth` read from the live pool; `addLiquidity` minted to caller. Skew to 66,966 → 9 migrations × 377.71 LP → burn → dump → **+245.42 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-Cellframe_exp` forks BSC at block **28,708,273**:

- PoC: skew 475,000 CELL → 9× migrate → 3,399.43 LP → burn/dump → **+245.42 WBNB** (tx `0x943c2a5f…09a6`).
- Registry notes: LpMigration v0.8.17 opt 200; classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/defi/slippage · vuln/governance/flash-loan-attack`.
