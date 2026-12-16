# 2025-05 — Beta (BETA) Presale (BSC): **`set(address)` is public and unguarded**, overwriting `withdrawAddress`, and `deposit()` enforces its 100 BNB max only **per `msg.sender`** while forwarding each deposit to `withdrawAddress` — cycle deposits through 70 child contracts with DODO flash 100 WBNB: 1.92 WBNB + 46.47 BUSD

**Incident summary:** **`PresaleBEP20`** (`0x760C2Aa22220f24B9343b2a91A62dD664953853`, BSC, verified `^0.6.x`) is a simple BNB-for-BETA presale: `deposit()` (or `receive()`) mints BETA at a fixed rate (`rewardTokenCount = 0.0146627 e…`) and **forwards every deposit immediately to a configurable `withdrawAddress`** via `withdrawAddress.transfer(address(this).balance)`. Two design choices turn it into a drain: (1) **anyone can call the public, unguarded `set()`** to overwrite `withdrawAddress` — the address that receives every deposit; (2) `deposit()` enforces its **100 BNB maximum only per `msg.sender`** while immediately forwarding the funds. So a single attacker recycles the same flash-loaned BNB through many fresh `msg.sender`s whose `withdrawAddress` points back at the attacker. Bugs: missing auth on `set()`, incorrect order of operations in fee/limit logic.

Attack (BSC, block **49,951,833**, **2025-05**, tx `0x47670c20325924e89aa87fcdd41df88c21246bd972056736e7964799831abf12`; attacker EOA `0xc49f2938327aA2cDc3F2f89Ed17B54b3671F05dE`, contract `0x627ba7A2b5c07546D38614315CE85f28B332d79c`):
1. takes a **100 WBNB flash loan** from a DODO pool, unwraps to BNB;
2. spins up **70 `BetaDepositCycler` child contracts**; each calls the public `set()` to point `withdrawAddress` at the borrower, then `deposit()`s — the deposit is forwarded straight back to the attacker while minting BETA;
3. recycles the same BNB across all 70 children, siphoning the presale's own BNB/BUSD;
4. attacker WBNB 0 → **1.921686798824852706**, BUSD 0 → **46.474821659738262175** (DODO pool ends holding 261.758849579073468662 WBNB); ≈**1,700+ USD**.

**Loss: 1.92 WBNB + 46.47 BUSD (~$1.7K).** Bug class: **permissionless `set(address)` lets anyone redirect the presale withdrawal address, and `deposit()` enforces its 100 BNB max only per `msg.sender` while forwarding funds**.

| Field | Value |
|---|---|
| Date | 2025-05 (block **49,951,833**) |
| Chain / block | BSC |
| Vulnerable contract | `PresaleBEP20` `0x760C2Aa22220f24B9343b2a91A62dD664953853` (`^0.6.x`) |
| Attacker | EOA `0xc49f2938…05dE` / contract `0x627ba7A2…d79c` |
| Attack tx | `0x47670c20325924e89aa87fcdd41df88c21246bd972056736e7964799831abf12` |
| Loss | **1.9217 WBNB + 46.4748 BUSD (~$1.7K)** |
| Bug class | Public `set()` + per-sender cap |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-BetaPresale_exp/BetaPresale_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BetaPresale_exp" (rewrite)

DODO flash 100 WBNB → 70 child contracts call `set()` + `deposit()` → recycle to attacker → 1.92 WBNB + 46.47 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-BetaPresale_exp` forks BSC at block **49,951,833**:

- PoC: 70 cyclers; **1.921686798824852706 WBNB + 46.474821659738262175 BUSD** (tx `0x47670c20…bf12`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-order-of-operations · vuln/defi/fee-manipulation`.
