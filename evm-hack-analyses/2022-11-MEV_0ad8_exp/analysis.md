# 2022-11 — MEV bot `0x0AD8…afd4`: selector `0x090f88ca` executes a caller-supplied `bytes` blob against a caller-supplied token — no access control, so a standing USDC approval pays out 91,638.11 USDC (the victim's whole balance)

**Incident summary:** The contract at **`0x0AD8229D4bC84135786AE752B9A9D53392A8afd4`** (Ethereum mainnet, unverified) is a generic "MEV bot / swap router" that exposes a function — selector **`0x090f88ca`** — which takes a caller-supplied **`bytes` blob and a caller-supplied token address** and **executes the blob verbatim as a call against that token**. There is **no access control** on this entry point and **no validation** that the forwarded calldata is a benign swap. Because the router is a frequent counterparty for swaps, victims had granted it **infinite ERC-20 approvals** (standard router UX). The attacker simply asks the router to execute `USDC.transferFrom(victim, attacker, USDC.balanceOf(victim))`: the router is `msg.sender` of the `transferFrom`, the victim's allowance is `type(uint256).max`, so the transfer succeeds and the victim's **entire 91,638.11 USDC** moves to the attacker in one call — the router acting as a **confused deputy**.

On **~9 November 2022** (fork block **15,926,096**, tx `0x674f74b30a3d7bdf15fa60a7c29d96a402ea894a055f624164a8009df98386a0`) the victim `0x211B6a1137BF539B2750e02b9E525CF5757A35aE` (approval granter) lost everything to attacker/recipient `0xAE39A6c2379BEF53334EA968F4c711c8CF3898b6`. **Loss: 91,638.11 USDC (~$91.6K) — the victim's entire USDC balance.** Bug class: **arbitrary external call with attacker-controlled target + calldata → standing-approval theft**. Mitigation: never give perpetual approvals to bots; bots must verify the caller is the operator and restrict target/selector.

| Field | Value |
|---|---|
| Date | ~9 November 2022 (fork block **15,926,096**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MEV bot / router `0x0AD8229D4bC84135786AE752B9A9D53392A8afd4` (unverified) — selector `0x090f88ca` arbitrary call |
| Abused token | USDC `FiatTokenProxy` `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` |
| Victim (approval granter) | `0x211B6a1137BF539B2750e02b9E525CF5757A35aE` |
| Attacker EOA / recipient | `0xAE39A6c2379BEF53334EA968F4c711c8CF3898b6` |
| Attack tx | `0x674f74b30a3d7bdf15fa60a7c29d96a402ea894a055f624164a8009df98386a0` |
| Loss | **91,638.11 USDC (~$91.6K)** |
| Bug class | Arbitrary external call with attacker-controlled target + calldata → standing-approval theft |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MEV_0ad8_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MEV_0ad8_exp" (rewrite)

The contract at `0x0AD8…afd4` is a generic "MEV bot / swap router" exposing a function (selector `0x090f88ca`) that takes a caller-supplied `bytes` blob and **executes it verbatim as a call against a caller-supplied token address**. There is **no access control** on this entry point and **no validation** that the forwarded calldata is a benign swap. Because the router is a frequent counterparty for swaps, victims granted it **infinite ERC-20 approvals**; the attacker asks the router to execute `USDC.transferFrom(victim, attacker, USDC.balanceOf(victim))` — the router is `msg.sender` of that `transferFrom` and the victim's allowance is `type(uint256).max`, so the victim's entire **91,638.11 USDC** is moved in a single call. The router acts as a **confused deputy**: its standing approvals are spent on behalf of an arbitrary, unauthenticated caller.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-MEV_0ad8_exp` forks Ethereum at block **15,926,096**:

- PoC: call `0x0AD8…afd4` selector `0x090f88ca` with the USDC target and `transferFrom(0x211B…35aE, 0xAE39…98b6, 91,638.11e6)` → **91,638.11 USDC** to the attacker (tx `0x674f74b3…86a0`).
- Registry notes: vulnerable contract unverified, PoC `^0.8.10`; bug class "arbitrary external call with attacker-controlled target+calldata → standing-approval theft".
