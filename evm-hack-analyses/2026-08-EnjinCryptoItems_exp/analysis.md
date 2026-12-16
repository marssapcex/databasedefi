# 2026-08 — EnjinCryptoItems: Enjin "Crypto Items" — unprotected registry initialize() → manager takeover → delegatecall-body injection drains the ERC-1155 item reserve

**Incident summary:** 1. Every Enjin "Crypto Items" item is fronted by a logicless per-item ERC-1155 adapter clone. The clone has no logic of its own: for *any* selector it looks up delegates(selector) on its contract registry and delegatecalls whatever implementation address is stored there. 2. The two live registries expose an initialize(uint256) with no access control and no initialized check. The attack contract calls registry.initialize(1), which writes the caller into the registry's pending-manager slot (output.txt:1740–output.txt:1744); acceptManager() then promotes it to full manager — ManagerUpdate fires from the original manager 0x1952e45D to the attacker (output.txt:1748). 3. As manager, the attacker calls updateContract(impl, "<sig>;", …) to register its own code as the body the clones delegatecall for pwnNF/pwnFT (output.txt:1753, output.txt:1768), and registers a no-op stub for initialize/acceptManager to re-lock the init path and fence the original manager out (output.txt:1785, output.txt:1797). Both registries are taken the same way (output.txt:1812–output.txt:1823). 4. The installed body

**Loss: 5,231,353 ENJ (≈ $142K at incident-time price), melted out of the item reserve in a single transaction (output.txt:1540, output.txt:5661)..** Bug class: **vuln/access-control/missing-auth · vuln/access-control/uninitialized-proxy · vuln/access-control/admin-takeover · vuln/logic/arbitrary-external-call**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / fork 25,834,070 (parent of the exploit block) / ~2026-08-26 |
| Chain / block | Ethereum (chainId 1) / fork 25,834,070 (parent of the exploit block) / ~2026-08-26 |
| Vulnerable contract | The two Enjin "contract registries" — Registry A 0x13fA4b9a…b157 and Registry B 0x268C039A…B27f — each exposing an unprotected initialize(uint256), plus the per-item adapter-clone delegatecall pattern they drive. |
| Attacker | 0x5ec1ba78…8ca5 |
| Attacker contract | 0x7083Ddec…D321 (became registry manager on-chain). In this reconstruction the stand-in attack contract is deployed fresh and appears in the trace as EnjinCryptoItemsAttack 0x5615dE…b72f. |
| Attack tx | 0xd4a382da03c99ce3084661b913b50b525a4b283f66f510bcf1040152830b2a7e @ block 25,834,071 |
| Loss | 5,231,353 ENJ (≈ $142K at incident-time price), melted out of the item reserve in a single transaction (output.txt:1540, output.txt:5661). |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/uninitialized-proxy · vuln/access-control/admin-takeover · vuln/logic/arbitrary-external-call |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-EnjinCryptoItems_exp/EnjinCryptoItems_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-EnjinCryptoItems_exp" (rewrite)

1. Every Enjin "Crypto Items" item is fronted by a logicless per-item ERC-1155 adapter clone. The clone has no logic of its own: for *any* selector it looks up delegates(selector) on its contract registry and delegatecalls whatever implementation address is stored there. 2. The two live registries expose an initialize(uint256) with no access control and no initialized check. The attack contract calls registry.initialize(1), which writes the caller into the registry's pending-manager slot (output.txt:1740–output.txt:1744); acceptManager() then promotes it to full manager — ManagerUpdate fires from the original manager 0x1952e45D to the attacker (output.txt:1748). 3. As manager, the attacker calls updateContract(impl, "<sig>;", …) to register its own code as the body the clones delegatecall for pwnNF/pwnFT (output.txt:1753, output.txt:1768), and registers a no-op stub for initialize/acceptManager to re-lock the init path and fence the original manager out (output.txt:1785, output.txt:1797). Both registries are taken the same way (output.txt:1812–output.txt:1823). 4. The installed body

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-EnjinCryptoItems_exp`: loss 5,231,353 ENJ (≈ $142K at incident-time price), melted out of the item reserve in a single transaction (output.txt:1540, output.txt:5661).; date Ethereum (chainId 1) / fork 25,834,070 (parent of the exploit block) / ~2026-08-26.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/uninitialized-proxy · vuln/access-control/admin-takeover · vuln/logic/arbitrary-external-call`.
