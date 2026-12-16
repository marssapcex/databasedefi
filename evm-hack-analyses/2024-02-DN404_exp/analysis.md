# 2024-02 — DN404 `LinearVesting`: `init(initToken, initPeriods, initInterval)` is a plain **public** function with no `initializer` modifier, no caller check and no flag — it sets `token`, `periods`, `interval` and **`owner = msg.sender`**; call `init(WETH, 1, 1e18)` to take ownership, then `withdraw(FLIX, 685000e18, attacker)` drains the vesting escrow, dump into FLIX/USDT: 169,577.74 USDT

**Incident summary:** `LinearVesting` (`0x2c7112245Fc4af701EBf90399264a7e89205Dad4`) is deployed behind an OpenZeppelin `TransparentUpgradeableProxy` as a linear-release escrow: a `handler` adds schedules (`addLinearVesting`, lines 239-258) and beneficiaries call `release(index)` (325-340); roles `owner` and `handler` govern `setHandler`, `setSwitchOperator` etc. Its **`init(initToken, initPeriods, initInterval)`** (contracts_LinearVesting.sol:55-64) — which sets `token`, `periods`, `interval` **and `owner = msg.sender`** — is a plain `public` function with **no `initializer` modifier, no caller check, no "already initialized" flag**. (`withdraw` is gated only by `onlyOwner`, lines 376-385.)

Attack (Ethereum mainnet, block **19,196,685**, **Feb 2024**, tx `0xbeef09ee9d694d2b24f3f367568cc6ba1dad591ea9f969c36e5b181fd301be82`; attacker EOA `0xd215ffaf0f85fb6f93f11e49bd6175ad58af0dfd`, contract `0xd129d8c12f0e7aa51157d9e6cc3f7ece2dc84ecd`):
1. calls `init(WETH, 1, 1e18)` on the proxy — storage slot 1 (`owner`, was `0x5a57…f2df`) flips to the attacker and slot 0 (`token`, was FLIX) flips to WETH (trace lines 34-38);
2. calls `withdraw(FLIX, 685000e18, attacker)` — `onlyOwner` now passes — and the proxy transfers **all 685,000 FLIX** (`0x83Cb9449b7077947a13Bf32025A8eAA3Fb1D8A5e`) held for vesting;
3. dumps them in the FLIX/USDT Uni V3 pool `0xa7434b755852F2555D6F96B9E28bAfE92F08Df97` → **169,577.736489 USDT (~$170K)**; no flash loan, no price manipulation, no reentrancy.

**Loss: ~$170K (169,577.74 USDT).** Bug class: **missing initializer guard / public privileged `init` → unauthorized ownership takeover → arbitrary token drain via `withdraw`**.

| Field | Value |
|---|---|
| Date | Feb 2024 (block **19,196,685**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `LinearVesting` proxy `0x2c7112245Fc4af701EBf90399264a7e89205Dad4` — `init` |
| Victim tokens | 685,000 FLIX `0x83Cb9449…8A5e` |
| Exit pool | FLIX/USDT Uni V3 `0xa7434b755852F2555D6F96B9E28bAfE92F08Df97` |
| Attacker | EOA `0xd215ffaf…0dfd` / contract `0xd129d8c1…4ecd` |
| Attack tx | `0xbeef09ee9d694d2b24f3f367568cc6ba1dad591ea9f969c36e5b181fd301be82` |
| Loss | **169,577.74 USDT (~$170K)** |
| Bug class | Public re-init takes ownership |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DN404_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DN404_exp" (rewrite)

`init(WETH, 1, 1e18)` → owner = attacker → `withdraw(FLIX, 685k, attacker)` → dump → **169,577.74 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-DN404_exp` forks Ethereum at block **19,196,685**:

- PoC: 685,000 FLIX → **169,577.736489 USDT** (tx `0xbeef09ee…be82`).
- Registry notes: classes `vuln/access-control/uninitialized-proxy`.
