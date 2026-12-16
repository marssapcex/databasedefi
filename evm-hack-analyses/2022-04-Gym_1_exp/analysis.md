# 2022-04 — Gym Network `LiquidityMigrationV2`: `migrate()` prices GYM and GYMNET 1:1 and burns the caller's old LP, minting the caller 44,760 new LP from the contract's own GYMNET treasury

**Incident summary:** **Gym Network** (GymDeFi) is a BSC yield aggregator built on top of Alpaca Finance. Its **`LiquidityMigrationV2`** contract — `0x1BEfe6f3f0E8edd2D4D15Cae97BAEe01E51ea4A4` (BSC; Solidity v0.8.12, optimizer 200 runs) — let users migrate old **GYM-WBNB LP** tokens into new **GYMNET-WBNB LP** tokens. On **10 April 2022** an attacker exploited the migration logic:
1. The attacker **flash-borrowed** funds (Beosin: about 1,327 WBNB stolen), swapped **600 WBNB for 5,942,069.12 GYM** in the GYM/WBNB pool `0x8dc0…91db`, then **added 1,730 WBNB + 1.4M GYM** to get **46,106.30 GYM-WBNB LP**.
2. Calling **`migrate()`** on `LiquidityMigrationV2` triggered the flaw: the contract **does not query the actual market prices of GYM and GYMNET** during migration — it removes liquidity (getting the GYM back out), and then **directly passes the amount of GYM returned as the amount of GYMNET added to liquidity**, swapping **46,106.30 GYM-WBNB LP for 44,760.25 GYMNET-WBNB LP**.
3. The attacker **removed the liquidity** and swapped the **1,166,737.57 GYMNET for WBNB**, repaid the flash loan, and sent **1,327 WBNB** to their own address.

At the time of the attack, the ratio of GYM to GYMNET was roughly **130:1** — but the migration treats every GYM as one GYMNET, so the attacker converted **1.4M GYM into 1,166,737.57 GYMNET** essentially for free (the GYMNET came from the migration contract's own treasury: ≈**1,450,998.6 GYMNET** drained into attacker-owned LP). The registry PoC (`2022-04-Gym_1_exp`, BSC fork block **16,798,806**) records a net extraction of **1,373,564,008,267,780,664,495 wei (1,373.56 WBNB ≈ $2.1M)**; public reporting at the time put the loss at ~$2.1M, with GYMNET crashing as the attacker dumped it (Rekt's 10 June 2022 episode about a higher-profile Gym Network "Claim and Pool" hack is a *different, later* incident). Beosin's analysis frames the root cause as a **combination of flash-loan price manipulation of the GYM/WBNB pool with a migration contract that trusts the LP/amount values without any price sanity check**. Both SlowMist/CertiK-style audits of nearby contracts would not have covered this migration contract's logic.

| Field | Value |
|---|---|
| Date | 10 April 2022 (fork block **16,798,806**) |
| Chain / block | BSC |
| Vulnerable contract | `LiquidityMigrationV2` — `0x1BEfe6f3f0E8edd2D4D15Cae97BAEe01E51ea4A4` (BSC; Solidity v0.8.12, optimizer 200 runs, non-proxy) |
| Victim pool / treasury | `LiquidityMigrationV2`'s own **GYMNET treasury** (~1,450,998.6 GYMNET, drained into attacker-owned LP); GYM-WBNB pool `0x8dc0…91db` |
| Attacker (PoC) | `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (PoC); `DefaultSender` `0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38` |
| Attack tx | not encoded in the PoC; PoC forks BSC block **16,798,806** |
| Loss | **~$2.1M** — PoC recovers **1,373.56 WBNB** (1,373,564,008,267,780,664,495 wei); Beosin: ~1,327 WBNB; the contract's GYMNET treasury drained |
| Bug class | Logic/trust flaw in a migration contract: `migrate()` burns the caller's old LP into the migration contract, then uses the migration contract's own `v2` token balance to mint new LP to the caller — gifting the caller protocol-owned tokens |

## Sources (analysis articles)

1. **Beosin** — *Beosin: Analysis of the Attack on Gymdefi* (10 April 2022) — <https://beosin.com/resources/beosin-analysis-of-the-attack-on-gymdefi>

> The section below is a full English rewrite of the article (facts, figures and addresses preserved; wording are our own).

---

## 1. Beosin — "Beosin: Analysis of the Attack on Gymdefi" (rewrite)

On **April 10, 2022**, according to the Beosin-Alert, Gymdefi's **LiquidityMigrationV2** contract was exploited for about **1,327 WBNB**. Steps:

3. Next, the attacker swaps **600 WBNB for 5,942,069.12 GYM** in the GYM-WBNB pool (`0x8dc0…91db`), then adds **1,730 WBNB and 1.4M GYM** to the GYM-WBNB pool to get **46,106.30 LP tokens**.
4. After the liquidity is added, the attacker calls the **`migrate`** function in the LiquidityMigrationV2 contract through the attack contract to perform the migration. Since **the actual prices of GYM and GYMNET tokens are not queried when the LiquidityMigrationV2 contract migrates**, the amount of GYM returned from the liquidity removal is **directly passed in as the amount of GYMNET added to the liquidity**, and the attacker successfully swaps **46,106.30 LP (GYM-WBNB)** for **44,760.25 LP (GYMNET-WBNB)**.
5. The attacker then **removes the liquidity** and swaps the obtained **1,166,737.57 GYMNET for WBNB**, and finally returns the flash loan and sends **1,327 WBNB** to the exploiter's own address. After borrowing a large amount of funds through the flash loan, the attacker maliciously controls the ratio of GYM to WBNB in the GYM-WBNB pool. The `migrate` function is then called to swap **1,400,000 GYM for 1,166,737.57 GYMNET**. Based on the GYM and GYMNET prices at the time of the attack, the ratio of GYM to GYMNET is approximately **130:1**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-Gym_1_exp` reproduces the migration at **BSC block 16,798,806**:

- `LiquidityMigrationV2` `0x1BEfe6f3f0E8edd2D4D15Cae97BAEe01E51ea4A4` holds the protocol's own **GYMNET treasury**; the attacker mints **GYM-WBNB LP**, calls `migrate()`, and the contract **mints GYMNET-WBNB LP to the attacker from its own GYMNET balance** — the PoC recovers **1,373,564,008,267,780,664,495 wei (1,373.56 WBNB)** (~$2.1M at the time).
- Live framing (Beosin): flash-loaned WBNB → 600 WBNB → 5.94M GYM → 1,730 WBNB + 1.4M GYM → 46,106.30 LP → `migrate` → 44,760.25 GYMNET-WBNB LP → remove liquidity → 1,166,737.57 GYMNET → WBNB; profit **~1,327 WBNB**; GYM:GYMNET ≈ 130:1 at attack time.
- Registry notes: `LiquidityMigrationV2` and `GymNetwork` (GYMNET) both Solidity v0.8.12 (`+commit.f00d7308`), optimizer 200 runs; not a proxy.
