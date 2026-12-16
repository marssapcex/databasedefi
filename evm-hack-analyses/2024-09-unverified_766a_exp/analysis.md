# 2024-09 — Swap helper `0x71cd…` (BSC): its public `pancakeV3SwapCallback` decodes an attacker-controlled `(tokenSource, payer)`, reads `token1()` **from `tokenSource`** (the attacker's own contract, returning WBNB), and runs `WBNB.transferFrom(payer, msg.sender, amount1Delta)` — no check the caller is a real pool: point `payer` at a wallet that approved the helper: 0.18416 WBNB

**Incident summary:** `0x71cd31a564FF30ba61d7167a02Babc1484034E84` (BSC, **unverified**, owner `0xa1626d9A9233807cD661872BfAc7F2D0A8A51E1a`) is a small swap-helper/router-like contract exposing a public **`pancakeV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes data)`** (selector `0x23a69e75`). A genuine Uniswap/Pancake V3 callback is only ever called by a real pool, and a correct implementation verifies `msg.sender` is a factory-deployed pool before paying. **This helper does neither**: it (1) decodes `data` into an attacker-controlled `(tokenSource, payer)` pair; (2) reads `token1()` **from `tokenSource`** (the attacker's own contract, which simply returns WBNB); (3) executes **`WBNB.transferFrom(payer, msg.sender, amount1Delta)`** — pulling WBNB from `payer` to whoever called the callback. Because the callback is permissionless and never checks the caller against a known pool, any EOA can call it directly, pass `payer` = a wallet that has approved the helper, set `amount1Delta` to any value within that wallet's allowance, and have the WBNB sent to themselves. (TenArmor post-mortem linked.)

Attack (BSC, block **42,357,807**, **2024-09-18** 09:26 UTC, tx `0x73d459ad3c926f5247a2018197d13b2a0acbc1fc46e1e54525c210a46130a56b`; attacker EOA `0xbA35D089adDaC99A8e7BcD1a25712B1702623Ae3`, contract `0xD310431E98412Eb9a7c66808478bF08fdea81E2a`; victim EOA `0x766a0936FF0aD045d39871846194eDBd5DF63a58` — the PoC header calls the victim the "vulnerable contract"):
1. deploys a fake `tokenSource` returning WBNB from `token1()`;
2. calls `pancakeV3SwapCallback(0, 0.18416e18, abi.encode(tokenSource, victim))`;
3. the helper pulls **0.18416 WBNB** (`0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c`) from the victim's pre-approved allowance to the attacker (~$100).

**Loss: ~0.18416 WBNB (~$100).** Bug class: **missing caller authentication in an AMM swap callback (un-trusted-target / spoofable-pool callback) → theft of a pre-approved token allowance**.

| Field | Value |
|---|---|
| Date | 2024-09-18 (block **42,357,807**) |
| Chain / block | BSC |
| Exploited contract | swap helper `0x71cd31a564FF30ba61d7167a02Babc1484034E84` (unverified) |
| Victim EOA | `0x766a0936FF0aD045d39871846194eDBd5DF63a58` |
| Token drained | WBNB `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c` |
| Attacker | EOA `0xbA35D089…3Ae3` / contract `0xD310431E…1E2a` |
| Attack tx | `0x73d459ad3c926f5247a2018197d13b2a0acbc1fc46e1e54525c210a46130a56b` |
| Loss | **0.18416 WBNB (~$100)** |
| Bug class | Spoofable Pancake V3 callback |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *unverified_766a_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "unverified_766a_exp" (rewrite)

Fake `tokenSource` returns WBNB → direct callback call → `transferFrom(victim, msg.sender, amount1Delta)`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-unverified_766a_exp` forks BSC at block **42,357,807**:

- PoC: **0.18416 WBNB** from victim's allowance (tx `0x73d459ad…a56b`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
