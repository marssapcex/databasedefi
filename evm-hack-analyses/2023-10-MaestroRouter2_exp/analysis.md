# 2023-10 — Maestro Router 2: selector `0x9239127f` takes a token address and a **raw calldata blob** and executes it against that token from the router's own context with no validation — craft `transferFrom(victim, attacker, balance)` and the router every user gave infinite MOG approval to pulls the whole balance: 14.04 WETH this tx (~280 ETH campaign)

**Incident summary:** Maestro (a Telegram trading bot) router proxy **`0x80a64c6D7f12C47B7c66c5B4E20E72bc1FCd5d9e`** (logic `0x8EAE9827b45bcC6570c4e82b9E4FE76692b2ff7a`, unverified; both delegatecall). It exposes a function with selector **`0x9239127f`** that takes a token address and a raw `bytes` calldata blob and **executes that calldata against that token from the router's own context**, with no validation of target or function. Maestro users grant the router an **infinite ERC20 allowance** for trading UX, so the blob can be `transferFrom(victim, attacker, victimBalance)` — the router, already approved by every victim, pulls each victim's entire MOG (`0xaaeE1A9723aaDB7afA2810263653A34bA2C21C7a`, Solidity v0.8.18).

Attack (Ethereum mainnet, fork at **18,423,219**, **24 October 2023**, first attack tx `0xc087fbd68b9349b71838982e789e204454bfd00eebf9c8e101574376eb990d92`; attacker EOA `0xce6397e53c13ff2903ffe8735e478d31e648a2c6`, contract `0xe6c6e86e04de96c4e3a29ad480c94e7a471969ab`; sell venue Uni V2 MOG/WETH `0xc2eaB7d33d3cB97692eCB231A5D0e4A649Cb539d`):
1. loops over **7 victims**, reading `allowance(victim, router)` and `balanceOf(victim)`, taking the smaller;
2. `router.0x9239127f(MOG, transferFromCalldata, 0, false)` → logic `delegatecall` → `MOG.transferFrom(victim → attacker, balance)`;
3. dumps **565,463,522,794.18 MOG** into the MOG/WETH pool for **14.04 WETH**; campaign repeated over ~12 txs for **~280 ETH** combined.

**Loss: ~280 ETH campaign (14.04 WETH this tx).** Bug class: **arbitrary external call / unvalidated calldata forwarding → approval theft (`transferFrom` of third-party funds)**.

| Field | Value |
|---|---|
| Date | October 24, 2023 (fork at **18,423,219**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Maestro Router 2 proxy `0x80a64c6D…5d9e` (logic `0x8EAE9827…ff7a`) — selector `0x9239127f` |
| Victims | 7 Maestro users with infinite MOG allowance (this tx) |
| Attacker | EOA `0xce6397e5…a2c6` / contract `0xe6c6e86e…69ab` |
| First attack tx | `0xc087fbd68b9349b71838982e789e204454bfd00eebf9c8e101574376eb990d92` |
| Loss | **+14.0409 WETH (≈280 ETH campaign)** |
| Bug class | Arbitrary `transferFrom` via router calldata |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MaestroRouter2_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MaestroRouter2_exp" (rewrite)

`0x9239127f(MOG, transferFrom(x, attacker, bal), 0, false)` ×7 victims → 565.46B MOG → **14.04 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-MaestroRouter2_exp` forks Ethereum at block **18,423,219**:

- PoC: 7 victims; 565,463,522,794.18 MOG → **+14.0409 WETH** (tx `0xc087fbd6…0d92`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
