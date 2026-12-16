# 2025-02 — Bybit cold wallet (ETH): **not a contract bug** — Lazarus compromised the Safe{Wallet} front-end/signing flow so the signers approved an `execTransaction` with **`operation = DelegateCall`** to a Trojan whose body is `masterCopy = to;` — slot 0 of the Safe proxy — then `sweepETH()` / `sweepERC20()`: 401,346.77 ETH + 8,000 mETH + 15,000 cmETH + 90,375.55 stETH (~$1.46–1.5B)

**Incident summary:** Bybit's cold wallet is a **Gnosis Safe v1.1.1 proxy** (`0x1Db92e2EeBC8E0c075a02BeA49a2935BcD2dFCF4`, Solidity v0.5.14) holding only `masterCopy`, delegating every call to the `GnosisSafe` singleton (`0x34CfAC…`, the shared ver 1.1.1 singleton); `execTransaction(...)` (GnosisSafe.sol:774) checks ≥ threshold owner signatures over EIP-712 (to, value, data, **operation**, …). **This was not an exploit of a flaw in the Gnosis Safe contracts — the Safe behaved exactly as designed.** It was a **supply-chain/signing-infrastructure compromise**: the attacker (Lazarus / TraderTraitor, DPRK) compromised the Safe{Wallet} front-end/signing flow so Bybit's authorized signers were shown a benign transaction while they actually signed a malicious one. The malicious transaction was a single `execTransaction` with **`operation = DelegateCall`** to a purpose-built Trojan contract (`0x96221423681A6d52E184D440a8eFCEbB105C7242`). Because the Safe executes DelegateCall payloads **in the proxy's own storage context**, the Trojan's one-line body — `masterCopy = to;` — wrote the **Backdoor** contract (`0xbDd077f651EBe7f7b3cE16fe5F2b025BE2969516`) into the proxy's storage slot 0, i.e. `masterCopy` (what every future call delegates to). After that single correctly-signed transaction the cold wallet was no longer a Safe — it was the attacker's Backdoor contract exposing `sweepETH()` and `sweepERC20()`.

Attack (Ethereum mainnet, fork block **21,895,237** (the change-masterCopy tx is in block **21,895,238**), **Feb 21, 2025**; attacker EOA `0x0fa09C3A328792253f8dee7116848723b72a6d2e`; change-masterCopy tx `0x46deef0f52e3a983b67abf4714448a41dd7ffd6d32d32da69d62081c68ad7882`; drain txs ETH `0xb61413c4…072c`, mETH `0xbcf316f5…`):
1. a correctly-signed `execTransaction` delegates into the Trojan, rewriting slot 0 `0x…34cfac… → 0x…bdd077f6…`;
2. the attacker calls `sweepETH()` and `sweepERC20()` on the now-Backdoor proxy — four clean transfers;
3. drained **401,346.77 ETH**, **8,000 mETH**, **15,000 cmETH**, **90,375.55 stETH** ≈ **506,722 ETH-equivalent, ~$1.46–1.5B** — the largest crypto theft ever recorded.

**Loss: ~$1.46–1.5B.** Bug class: **not a smart-contract bug — off-chain UI/signing compromise weaponizing the Safe `DelegateCall` operation to overwrite the proxy's `masterCopy` slot** (secret exposure / unsafe external call classes in registry).

| Field | Value |
|---|---|
| Date | Feb 21, 2025 (block **21,895,238**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Gnosis Safe proxy `0x1Db92e2EeBC8E0c075a02BeA49a2935BcD2dFCF4` (Safe v1.1.1, Solidity v0.5.14) |
| Attacker | EOA `0x0fa09C3A…6d2e` (Lazarus) / Trojan `0x96221423…7242` / Backdoor `0xbDd077f6…9516` |
| Attack tx (masterCopy) | `0x46deef0f52e3a983b67abf4714448a41dd7ffd6d32d32da69d62081c68ad7882` |
| Loss | **≈506,722 ETH-eq (~$1.46–1.5B)** |
| Bug class | Signing-flow compromise + DelegateCall slot overwrite |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bybit_exp* reproduction, 2025-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bybit_exp" (rewrite)

Signed `execTransaction` DelegateCalls Trojan → `masterCopy = to` (slot 0) → Backdoor `sweepETH`/`sweepERC20`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-Bybit_exp` forks Ethereum at block **21,895,237**:

- PoC: slot 0 overwrite; 401,346.77 ETH + 8,000 mETH + 15,000 cmETH + 90,375.55 stETH (tx `0x46deef0f…7882`).
- Registry notes: classes `vuln/access-control/secret-exposure · vuln/dependency/unsafe-external-call`.
