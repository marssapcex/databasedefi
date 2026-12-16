# 2025-08 — Pendle Reflector (Arbitrum): `reflect()` is permissionless and scales each routed call to **Reflector's own balance**, while trusting caller-supplied **market and limit-router addresses** — fake both to route the victim PT tokens' `transferFrom` out: ~$2,304

**Incident summary:** Pendle's `Reflector` (`0x5039Da22E5126e7c4e9284376116716A91782faF`, Arbitrum, v0.8.24, optimizer 1,000,000 runs) is a satellite contract holding idle SY/PT balances whose `reflect()` takes a blob of calldata (`inputData`), rescales the input amount to **Reflector's own token balance** and forwards the call to Pendle's canonical router. **Every address inside `inputData` is trusted** — and two are load-bearing: in the `swapExactSyForYt` path, `_scaleSyInput(market)` calls `IPMarket(market).readTokens()` on the **caller-supplied market** to discover the SY token and uses its balance; the **limit router** is also caller-supplied (missing auth / missing input validation / slippage). The attacker deployed one fake contract impersonating **both** a Pendle market (its `readTokens()` returns the victim PT token) and a limit router (its `fill()` pulls).

Attack (Arbitrum, block **363,776,990**, **2025-08**, tx `0xf6c6a639d644122803ecc655f6debdc5f2333516eedb9d5991088d170e2e36fb`; attacker EOA `0x6c1d0f1EF9ac1C989cCA02955d0e2b23d134e03A`, contract `0xb630D5Ba520Ca38E9137900BDFe2eD8900665D0D`):
1. calls the permissionless `reflect()` with the fake market/limit-router addresses;
2. `_scaleSyInput` reads the fake market's `readTokens()` → points at the victim PT (`PT-mPendle-27MAR2025` / `PT-stk-EPendle-27MAR2025`), scaled to Reflector's own balance;
3. the fake router's `fill()` executes the `transferFrom` draining Reflector's full balances;
4. loss **~$2,304.18** (full balances of `PT-mPendle-27MAR2025` and `PT-stk-EPendle-27MAR2025`).

**Loss: ~$2,304.18.** Bug class: **`reflect()` is permissionless and scales routed calls to the Reflector's own token balance while trusting caller-supplied market/limit-router addresses**.

| Field | Value |
|---|---|
| Date | 2025-08 (block **363,776,990**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `Reflector` `0x5039Da22E5126e7c4e9284376116716A91782faF` (v0.8.24) |
| Attacker | EOA `0x6c1d0f1E…e03A` / contract `0xb630D5Ba…5D0D` |
| Attack tx | `0xf6c6a639d644122803ecc655f6debdc5f2333516eedb9d5991088d170e2e36fb` |
| Loss | **~$2,304.18 (full PT balances)** |
| Bug class | Unvalidated market/router in reflect() |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-PendleReflector_exp/PendleReflector_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "PendleReflector_exp" (rewrite)

Permissionless `reflect()` with fake market (`readTokens` → victim PT) + fake limit router → drains PT balances.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-PendleReflector_exp` forks Arbitrum at block **363,776,990**:

- PoC: **~$2,304.18** drained (tx `0xf6c6a639…36fb`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/input-validation/missing · vuln/defi/slippage`.
