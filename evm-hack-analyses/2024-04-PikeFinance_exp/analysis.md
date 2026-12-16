# 2024-04 — Pike Finance: the UUPS proxy's `initialize(owner, wNative, uniswapHelper, token, swapFee, withdrawFee)` has **no effective re-initialization guard** — call it on the live, already-owned proxy, overwrite the owner slot, then `upgradeToAndCall(attackerContract, withdraw(attacker))` delegatecalls a malicious `withdraw` that forwards the proxy's entire ETH balance: 479.39 ETH

**Incident summary:** Pike Finance's custodial **`PikeFinanceProxy`** (`0xFC7599cfFea9De127a9f9C748CCb451a34d2F063`, ERC-1967 UUPS; original implementation `0xb30c120Eb92c120bF11B358b4B9961E6677b6ae7`, `proxiableUUID()` returns the canonical implementation slot `0x360894…bb2bbc`) held user funds in custody. Its **`initialize(owner, wNative, uniswapHelper, token, swapFee, withdrawFee)`** lacked an effective re-initialization guard: an attacker called `initialize()` directly against the already-deployed, already-owned proxy and **overwrote the owner slot** with their own address, along with other critical storage (`WNative`, `uniswapHelper`, `token`, fees). With ownership seized, the attacker immediately invoked **`upgradeToAndCall(attackerContract, withdraw(attacker))`**: UUPS rewrote the ERC-1967 implementation slot to point at the attacker's contract and then **delegate-called** the attacker's `withdraw(address)` in the proxy's storage context — where it simply forwarded the proxy's **entire ETH balance**.

Attack (Ethereum mainnet, block **19,771,058**, **Apr 24, 2024** — first of two Pike incidents, the second ~99,970 ARB ~Apr 30, tx `0xe2912b8bf34d561983f2ae95f34e33ecc7792a2905a3e317fcc98052bce66431`; attacker EOA `0x19066f7431df29a0910d287c8822936bb7d89e23`, contract `0x1da4bc596bfb1087f2f7999b0340fcba03c47fbd`):
1. calls `initialize(attacker, …)` on the live proxy → owner slot overwritten;
2. calls `upgradeToAndCall(attackerContract, withdraw(attacker))`;
3. the malicious `withdraw` delegatecalls and sends the whole balance to the attacker;
4. attacker balance **0 → 479.393838338750964434 ETH (≈ $1.58M)**; two external calls, zero prerequisites beyond gas.

**Loss: 479.39 ETH (≈$1.58M).** Bug class: **missing/bypassed initializer guard on a UUPS proxy `initialize()` → storage overwrite → unauthorized `upgradeToAndCall()` → arbitrary logic execution under the proxy's storage**.

| Field | Value |
|---|---|
| Date | Apr 24, 2024 (block **19,771,058**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PikeFinanceProxy` `0xFC7599cfFea9De127a9f9C748CCb451a34d2F063` (UUPS) |
| Victim | ETH held in custody by the proxy |
| Attacker | EOA `0x19066f74…9e23` / contract `0x1da4bc59…7fbd` |
| Attack tx | `0xe2912b8bf34d561983f2ae95f34e33ecc7792a2905a3e317fcc98052bce66431` |
| Loss | **+479.39 ETH** |
| Bug class | Re-initializable UUPS proxy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PikeFinance_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "PikeFinance_exp" (rewrite)

Call `initialize` → seize owner → `upgradeToAndCall(attacker, withdraw(attacker))` → proxy's 479.39 ETH forwarded.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-PikeFinance_exp` forks Ethereum at block **19,771,058**:

- PoC: 0 → **479.393838338750964434 ETH** (tx `0xe2912b8b…6431`).
- Registry notes: classes `vuln/access-control/uninitialized-proxy · vuln/dependency/upgradeable-contract`.
