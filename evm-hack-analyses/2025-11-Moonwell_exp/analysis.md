# 2025-11 — Moonwell (Base): the wrsETH `ChainlinkCompositeOracle` multiplied ETH/USD by an exchange-rate feed reporting **1,649,934.6** instead of ~1.0 with no plausibility check — borrow ~$88K against ~$0.07 of collateral: ~$1M total

**Incident summary:** Moonwell prices its `wrsETH` collateral with a **`ChainlinkCompositeOracle`** (`0x79C613…`, ChainlinkCompositeOracle.sol:133-160) that multiplies an ETH/USD feed by a "wrsETH→ETH exchange-rate" feed. At the attack block the wrsETH exchange-rate multiplier feed (`0xd7221b10FBBC1e1ba95Fd0B4D031C15f7F365296` → aggregator `0x4a61dB…`) was reporting **`1,649,934.6`** instead of the ~`1.0` an LST/ETH rate should hold — inflated ~1.65 million×. Moonwell's oracle stack performs **no plausibility validation**: the composite oracle only checks `price > 0 && answeredInRound == roundId` (:180-195) and the consuming `ChainlinkOracle.getChainlinkPrice` (`0xEC942bE8A8114bFD0396A5052c36027f2cA6a9d0`) only checks `answer > 0 && updatedAt != 0` (wrong feed / missing validation).

Attack (Base, block **37,722,881** (fork = attack block − 1), **November 2025**, tx `0x190a491c0ef095d5447d6d813dc8e2ec11a5710e189771c24527393a2beb05ac`; attacker EOA `0x6997a8c804642ae2de16d7b8ff09565a5d5658ff`, contract `0x42ecd332d47c91cbc83b39bd7f53cebe5e9734bb`; markets `mwrsETH` `0xfC41B49d064Ac646015b459C522820DB9472F4B5`, `mwstETH` `0x627Fe393Bc6EdDA28e99AE648fD6fF362514304b`):
1. deposits a dust amount of wrsETH as collateral, valued at the corrupted ~1.65M× price;
2. borrows against it — the reproduced single transaction nets **24.92 WETH ≈ $88K**;
3. total across Moonwell markets: **~$1M**.

**Loss: ~$1M total (single tx: 24.92 WETH ≈ $88K).** Bug class: **oracle price corruption — unbounded/unsanitized exchange-rate feed propagated into collateral valuation**.

| Field | Value |
|---|---|
| Date | November 2025 (block **37,722,881**) |
| Chain / block | Base |
| Vulnerable oracle | Moonwell `ChainlinkOracle` `0xEC942bE8A8114bFD0396A5052c36027f2cA6a9d0` + `ChainlinkCompositeOracle` (0.8.19) |
| Bad feed | wrsETH rate `0xd7221b10FBBC1e1ba95Fd0B4D031C15f7F365296` → `0x4a61dB…` (1,649,934.6) |
| Drained markets | `mwrsETH` `0xfC41B49d…F4B5` / `mwstETH` `0x627Fe393…304b` |
| Attacker | EOA `0x6997a8c8…58ff` / contract `0x42ecd332…34bb` |
| Attack tx | `0x190a491c0ef095d5447d6d813dc8e2ec11a5710e189771c24527393a2beb05ac` |
| Loss | **~$1M total (~$88K / 24.92 WETH single tx)** |
| Bug class | Oracle feed corruption |

## Sources (analysis articles)

1. **Registry write-up** — `2025-11-Moonwell_exp/Moonwell_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Moonwell_exp" (rewrite)

wrsETH rate feed reports 1.65M× → composite oracle value inflated → dust collateral → borrow 24.92 WETH (~$88K); ~$1M total.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-11-Moonwell_exp` forks Base at block **37,722,881**:

- PoC: **24.92 WETH (~$88K)** single tx; **~$1M** total (tx `0x190a491c…05ac`).
- Registry notes: classes `vuln/oracle/wrong-feed · vuln/oracle/missing-validation`.
