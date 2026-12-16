# 2023-09 — CEXISWAP: the UUPS proxy's `initialize()` was left callable by anyone — call it with your own addresses, get ADMIN_ROLE, then `upgradeToAndCall(attackerImpl, exploit2())` to `delegatecall` a `USDT.transfer` out of the proxy: 30,000 USDT

**Incident summary:** **CEXISWAP** (`0xB8a5890D53dF78dEE6182A6C0968696e827E3305`, `^0.8.9`) is an OpenZeppelin-style AccessControl token behind an **ERC-1967/UUPS proxy** whose **`initialize()` function was callable by anyone**. The deployed proxy custodied 30,000 USDT and its initializer had never been claimed in a protected way.

Attack (Ethereum mainnet, block **18,182,606**, 21 Sep 2023 06:56 UTC (PoC forks 18,182,605), tx `0xede72a74d8398875b42d92c550539d72c830d3c3271a7641ee1843dc105de59e`; attacker EOA `0x060C169C4517D52c4BE9a1Dd53e41a3328d16F04`, contract `0x8C425Ee62D18b65Cc975767C27c42dE548D133A1` (also the malicious implementation); Decurity reference):
1. calls **`initialize(...)`** passing its own address as treasury, community, admin and strategy → gains `ADMIN_ROLE` (and two custom roles) — full control;
2. calls **`upgradeToAndCall(maliciousImpl, exploit2())`** — the attacker now holds the upgrade role, so UUPS points the implementation at its own contract and immediately `delegatecall`s into it;
3. inside the `delegatecall`, `exploit2()` runs in the proxy's identity and executes `USDT.transfer(owner, USDT.balanceOf(address(this)))` — the proxy's entire **30,000 USDT** leaves; it then resets the implementation slot to hide tracks.
No flash loan, no manipulation — pure proxy-init access-control failure.

**Loss: ~$29,966 (30,000 USDT).** Bug class: **unprotected/uninitialized proxy initializer → privilege takeover → UUPS arbitrary upgrade & arbitrary-code `delegatecall`**.

| Field | Value |
|---|---|
| Date | 2023-09-21 06:56 UTC (block **18,182,606**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `CEXISWAP` UUPS proxy `0xB8a5890D53dF78dEE6182A6C0968696e827E3305` (`^0.8.9`) |
| Victim | the CEXISWAP proxy (30,000 USDT) |
| Attacker | EOA `0x060C169C…6F04` / contract `0x8C425Ee6…33A1` |
| Attack tx | `0xede72a74d8398875b42d92c550539d72c830d3c3271a7641ee1843dc105de59e` |
| Loss | **30,000 USDT (~$29,966)** |
| Bug class | Unprotected initializer + UUPS upgrade |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CEXISWAP_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Decurity)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CEXISWAP_exp" (rewrite)

`initialize(attacker…)` → ADMIN_ROLE → `upgradeToAndCall(maliciousImpl)` → delegatecall `USDT.transfer` → 30,000 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-CEXISWAP_exp` forks Ethereum at block **18,182,605**:

- PoC: **+30,000 USDT** (tx `0xede72a74…e59e`).
- Registry notes: classes `vuln/access-control/uninitialized-proxy · vuln/dependency/upgradeable-contract`.
