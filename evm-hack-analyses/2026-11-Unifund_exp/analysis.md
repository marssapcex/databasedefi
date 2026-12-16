# 2026-11 — Unifund: Unifund — a cyclic swap path double-counts WETH, and withdraw pays the phantom from the core

**Incident summary:** Unifund lets a group swap its pooled funds along an arbitrary Uniswap V2 path. A path that starts and ends on WETH should net about zero WETH. The swap facet instead accounts the input leg and the output leg as separate deltas against the same group ledger key, so the round trip is recorded as a WETH gain. finish() then withdraw() pay that phantom balance out of the core's shared pool, which holds other groups' funds. The whole sequence is reachable by a fresh contract. No role, no vm.prank of a protocol address, and no minted WETH: the 12 WETH working capital is a real Balancer flash loan, repaid in the callback. A control with the same setup and a non-cyclic path WETH -> A -> B does not drain the core. The core and the swap facet are unverified, so the playground marks the cyclic swapExactTokensForTokens call in the exploit. The loss is measured on the core's real WETH balance. path is WETH, A, B, WETH. A and B are scratch ERC20s the attacker deploys, and the three Uniswap V2 pairs are seeded so the round trip is routable. The ids on the real selectors are uint64 and three create p

**Loss: 0.655850116316355546 ETH net to the attacker after repaying a 12 WETH Balancer flash loan. The core loses 4.628136547384151187 WETH of the 4.994488833099649474 WETH it held.** Bug class: **vuln/logic/missing-validation · vuln/logic/state-update**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 26,388,566 / 2026-11 |
| Chain / block | Ethereum mainnet / fork block 26,388,566 / 2026-11 |
| Vulnerable contract | Unifund core 0x152ad66bd57da8d539abaaf98d7c378621c36227, unverified diamond. Swap facet 0x489176b37cb9da4149940707ce39135adc41cec5, unverified |
| Attacker | 0x6ee1702ca602ddab66f984aaebaac0451068f881 |
| Attack tx | 0x5f1e276e99e63289dd4932ad18a96d7642cbdc92241652ee175271b3e63027a0 (one of five) |
| Loss | 0.655850116316355546 ETH net to the attacker after repaying a 12 WETH Balancer flash loan. The core loses 4.628136547384151187 WETH of the 4.994488833099649474 WETH it held |
| Bug class | vuln/logic/missing-validation · vuln/logic/state-update |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-Unifund_exp/Unifund_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-Unifund_exp" (rewrite)

Unifund lets a group swap its pooled funds along an arbitrary Uniswap V2 path. A path that starts and ends on WETH should net about zero WETH. The swap facet instead accounts the input leg and the output leg as separate deltas against the same group ledger key, so the round trip is recorded as a WETH gain. finish() then withdraw() pay that phantom balance out of the core's shared pool, which holds other groups' funds. The whole sequence is reachable by a fresh contract. No role, no vm.prank of a protocol address, and no minted WETH: the 12 WETH working capital is a real Balancer flash loan, repaid in the callback. A control with the same setup and a non-cyclic path WETH -> A -> B does not drain the core. The core and the swap facet are unverified, so the playground marks the cyclic swapExactTokensForTokens call in the exploit. The loss is measured on the core's real WETH balance. path is WETH, A, B, WETH. A and B are scratch ERC20s the attacker deploys, and the three Uniswap V2 pairs are seeded so the round trip is routable. The ids on the real selectors are uint64 and three create p

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-Unifund_exp`: loss 0.655850116316355546 ETH net to the attacker after repaying a 12 WETH Balancer flash loan. The core loses 4.628136547384151187 WETH of the 4.994488833099649474 WETH it held; date Ethereum mainnet / fork block 26,388,566 / 2026-11.
- Registry classes: `vuln/logic/missing-validation · vuln/logic/state-update`.
