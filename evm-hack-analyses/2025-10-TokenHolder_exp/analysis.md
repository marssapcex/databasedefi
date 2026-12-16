# 2025-10 — TokenHolder / BorrowerOperationsV6 (BSC): public `sell()` performs an attacker-controlled `inchRouter.call(sellingCode)` while BorrowerOperationsV6 holds the `BORROWER_ROUTER_ROLE` on TokenHolder — re-enter `privilegedLoan()` and pull 20 WBNB per call (net 19.2 WBNB)

**Incident summary:** `TokenHolder` (proxy `0x2EeD3DC9c5134C056825b12388Ee9Be04E522173`, impl `0x3403f2Ba8aA448c208C2d1A41F2089c5a6f924e4`, BSC, v0.8.29) is a small lending vault holding WBNB and lending it via **`privilegedLoan()`**, correctly guarded by `onlyBorrowerRouter` (only `BORROWER_ROUTER_ROLE` may pull funds). `BorrowerOperationsV6` (impl `0x8c7f34436C0037742AeCf047e06fD4B27Ad01117`, proxy `0x616B36265759517AF14300Ba1dD20762241a…`, v0.8.29 optimizer off) **is that privileged router** — and its `sell()` makes an **attacker-controlled `inchRouter.call(sellingCode)`** with no caller auth and no router/token whitelist (unsafe external call / missing auth / confused deputy). So anyone can re-enter `TokenHolder.privilegedLoan()` through the privileged contract.

Attack (BSC, fork at **63,856,734** (one before 63,856,735), **Oct 2025**, tx `0xc291d70f281dbb6976820fbc4dbb3cfcf56be7bf360f2e823f339af4161f64c6`; attacker EOA `0x3fee6d8aaea76d06cf1ebeaf6b186af215f14088`, contract `0xe82Fc275B0e3573115eaDCa465f85c4F96A6c631`):
1. calls `BorrowerOperationsV6.sell()` with attacker-supplied `inchRouter` + `sellingCode` pointing back at `privilegedLoan()`;
2. BorrowerOperationsV6, as the role-holder, pulls **20 WBNB** from `TokenHolder` per call;
3. attacker net **19.2 WBNB** (0.8 WBNB goes to the protocol's own fee address); PoC demonstrates one call.

**Loss: 20 WBNB per call (attacker net 19.2 WBNB).** Bug class: **confused deputy / privileged-role abuse via unrestricted arbitrary external call**.

| Field | Value |
|---|---|
| Date | Oct 2025 (fork block **63,856,734**) |
| Chain / block | BSC |
| Vulnerable contract | `BorrowerOperationsV6` `0x8c7f34436C0037742AeCf047e06fD4B27Ad01117` (proxy `0x616B3626…`) |
| Victim vault | `TokenHolder` `0x2EeD3DC9c5134C056825b12388Ee9Be04E522173` |
| Attacker | EOA `0x3fee6d8a…4088` / contract `0xe82Fc275…c631` |
| Attack tx | `0xc291d70f281dbb6976820fbc4dbb3cfcf56be7bf360f2e823f339af4161f64c6` |
| Loss | **20 WBNB per call (net 19.2 WBNB)** |
| Bug class | Confused deputy via arbitrary call |

## Sources (analysis articles)

1. **Registry write-up** — `2025-10-TokenHolder_exp/TokenHolder_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "TokenHolder_exp" (rewrite)

`BorrowerOperationsV6.sell()` → `inchRouter.call(sellingCode)` as role-holder → re-enter `TokenHolder.privilegedLoan()` → 20 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-10-TokenHolder_exp` forks BSC at block **63,856,734**:

- PoC: **20 WBNB** drained, attacker net **19.2 WBNB** (tx `0xc291d70f…64c6`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
