# 2023-11 — SHIBAINU DAO: the ICO sold SHIBA at a fixed rate of 100,000 per $1 while the pool priced it ~50× higher, and `batchTransferLockToken` is **public with no access control and uses `super.transfer`** — skipping the vesting lock entirely; flash 20 WBNB, buy 507.68M SHIBA at presale, ship locked tokens to the pair via the unguarded path, `pair.swap` 30,948 USDT: 101.70 WBNB

**Incident summary:** The **SHIBAINU DAO** deployment on BSC is a two-contract presale system. **`ICO`** (`0xA4227de36398851aEBf4A2506008D0Aab2dd0E71`, Solidity v0.8.17) sold SHIBA via `buyByBnb` at a fixed `amountPerStable` of **100,000 SHIBA per $1** — $0.00001/SHIBA — while the live SHIBA/USDT PancakeSwap pool (`0xa19D2674A8E2709a92e04403F721d8448f802e1f`, v0.5.16) valued it at **~$0.00051**, a **~50×** gap. Vesting was supposed to block resale: every ICO purchase routes through `Token.transferLockToken`, recording the balance as **locked**, and the overridden `transfer()` refuses to move locked tokens (Token.sol:76+). But **`Token.batchTransferLockToken`** (`0x13B1F2E227cA6f8e08aC80368fd637f5084F10a5`, lines 63-74) is **public, has no access control, and moves tokens via `super.transfer` — skipping the lock check entirely**.

Attack (BSC, block **33,528,882**, **2023-11-16**, tx `0x75a26224da9faf37c2b3a4a634a096af7fec561f631a02c93e11e4a19d159477`; attacker EOA `0xb9bdc2537C6F4B587A5C81A67e7e3a4e6dDDa189`, contract `0xda148143379ae54e06d2429a5c80b19d4a9d6734`):
1. flash-loans 20 WBNB from DODO, unwraps to 20 BNB;
2. `ICO.buyByBnb{value: 20 BNB}` → **507,677,278 SHIBA** (≈5.077e26 wei) at the underpriced rate, recorded as *locked*;
3. `batchTransferLockToken([{pair, 507,677,278 SHIBA}])` ships the locked SHIBA straight into the pair;
4. `pair.swap(...)` extracts **30,948 USDT** (pool held ~69M SHIBA / 35.2K USDT);
5. USDT → WBNB ≈121.7 WBNB, repays 20 WBNB → **+101.697 WBNB (≈$25.8K)** + ~26.5 USDT residual.

**Loss: ~$31K (~101.70 WBNB + residual USDT).** Bug class: **mispriced primary-sale oracle + broken vesting-lock enforcement (missing access control / lock check on `batchTransferLockToken`) → flash-loan-funded arbitrage drain**.

| Field | Value |
|---|---|
| Date | 2023-11-16 (block **33,528,882**) |
| Chain / block | BSC |
| Vulnerable contracts | SHIBA `Token` `0x13B1F2E2…10a5` (v0.8.17, opt off) + `ICO` `0xA4227de3…0E71` |
| Victim pool | SHIBA/USDT pair `0xa19D2674A8E2709a92e04403F721d8448f802e1f` |
| Attacker | EOA `0xb9bdc253…a189` / contract `0xda148143…6734` |
| Attack tx | `0x75a26224da9faf37c2b3a4a634a096af7fec561f631a02c93e11e4a19d159477` |
| Loss | **+101.697 WBNB (~$25.8K)** |
| Bug class | Public `batchTransferLockToken` bypasses vesting lock |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ShibaToken_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ShibaToken_exp" (rewrite)

20 BNB → 507.68M SHIBA @ ICO → `batchTransferLockToken` bypass → `pair.swap` 30,948 USDT → **+101.697 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-ShibaToken_exp` forks BSC at block **33,528,882**:

- PoC: ICO price 50× below pool; net **+101.697 WBNB** + ~26.5 USDT (tx `0x75a26224…9477`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/access-control/missing-auth`.
