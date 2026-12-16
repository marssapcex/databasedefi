# 2023-06 — Contract `0x7657…`: public selector `0x0a8fe064(recipient, from, _, amount, _)` runs `USDT.transferFrom(from, this, amount)` then `approve(msg.sender, amount)` — anyone can spend any victim's standing allowance to this contract and sweep the proceeds: 20,000.01 USDT in the PoC (~$1,300 real)

**Incident summary:** The unverified contract **`0x76577603F99EAe8320F70B410a350a83D744CB77`** holds a public function with selector **`0x0a8fe064`** taking five ABI words `(address recipient, address from, uint256 _, uint256 amount, uint256 _)` — and **with no caller authentication of any kind** it (1) runs `USDT.transferFrom(from, address(this), amount)` relying on a **standing allowance** the victim had granted to the contract, (2) `USDT.approve(msg.sender, amount)` approving the caller for what was pulled, (3) calls back into `msg.sender` (`Sell(amount, 1)`) during which the caller does `USDT.transferFrom(contract → caller, amount)`, and (4) writes `msg.sender` into storage slot 6. Step 1 spends the **victim's** allowance while 2/3 deliver the proceeds to the **caller** — a pure approval-drainer.

Attack (Ethereum mainnet, block **17,511,178**, 2023-06-19 03:40 UTC, tx `0x74279a131dccd6479378b3454ea189a6ce350cce51de47d81a0ef23db1b134d5`; victim approver `0x637b935CbA030Aeb876eae07Aa7FF637166de4D6` had granted the contract a near-infinite USDT allowance `9.999e31`; attacker EOA `0x015d0b51d0a65ad11cf4425de2ec86a7b320db3f`, contract `0xfe2011dad32ad6dfd128e55490c0fd999f3d2221`): calls `0x0a8fe064(victim, …)`, draining the victim's **20,000.01 USDT** at fork block 17,511,177 (the real incident is labeled ~$1,300 USDC — the victim held less at the actual tx).

**Loss: 20,000.01 USDT in the PoC; ~$1,300 in the real incident.** Bug class: **missing access control — permissionless `transferFrom` of third-party allowances (approval-phishing drainer)**.

| Field | Value |
|---|---|
| Date | 2023-06-19 (block **17,511,178**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `0x76577603F99EAe8320F70B410a350a83D744CB77` (unverified) — selector `0x0a8fe064` |
| Token drained | USDT `0xdAC17F958D2ee523a2206206994597C13D831ec7` |
| Victim approver | `0x637b935CbA030Aeb876eae07Aa7FF637166de4D6` |
| Attacker | EOA `0x015d0b51…db3f` / contract `0xfe2011da…2221` |
| Attack tx | `0x74279a131dccd6479378b3454ea189a6ce350cce51de47d81a0ef23db1b134d5` |
| Loss | **20,000.01 USDT PoC (~$1,300 real)** |
| Bug class | Permissionless drain of standing allowances |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Contract_0x7657_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Contract_0x7657_exp" (rewrite)

`0x0a8fe064` pulls `USDT.transferFrom(victim, contract, amount)` on the victim's allowance, `approve`s the caller, and calls back so the caller takes it. Victim `0x637b935C…` had approved `9.999e31` USDT; **20,000.01 USDT** swept.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-Contract_0x7657_exp` forks Ethereum at block **17,511,177**:

- PoC: `0x0a8fe064` on victim → **20,000.01 USDT** (tx `0x74279a13…34d5`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-allowance`.
