# 2026-05 — Ekubo: Ekubo Protocol Exploit — Flash-Accounting pay() Funded From a Victim's Standing Approval

**Incident summary:** Ekubo is a singleton-style concentrated-liquidity DEX (the "all the tokens live in one Core contract" design, like Uniswap V4). All interactions happen inside a flash-accounting lock: you call Core.lock(), the Core calls you back at locked(...), and inside that window you may withdraw(token, recipient, amount) (which *adds* debt) and pay(token) (which *erases* debt). At the end of the lock the Core asserts every token debt nets to zero. The fatal detail is in how pay() decides how much credit you earned: pay() credits the locker for any increase in the Core's own balance — it never checks *who* paid. So inside payCallback the locker can satisfy the payment with WBTC.transferFrom(victim, Core, amount), draining a third party who happens to have an active WBTC allowance to the router. The locker then keeps the amount of WBTC it had already withdrawn to its own address. Debt nets to zero, the lock passes, and the victim is short the funds. The attack contract simply loops this 85 times, each iteration pulling 0.2 WBTC from the victim and forwarding it to the attacker EOA, for a total th

**Loss: ~$1.4M — 17.0 WBTC (1,700,000,000 at 8 decimals) drained from a single approving user.** Bug class: **vuln/dependency/unsafe-external-call · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 2026-05 (forked at the attack tx) |
| Chain / block | Ethereum mainnet / 2026-05 (forked at the attack tx) |
| Vulnerable contract | Ekubo Core (singleton / FlashAccountant) — 0xe0e0e08A6A4b9Dc7bD67BCB7aadE5cF48157d444 |
| Victim / pool | WBTC holder with a standing approval to the router — 0x765DECF4Fa157756e850C1079F60801b9219Edd1 |
| Attacker | 0xA911Ff351B143634Dbc5aF3E204EA074583A83e3 |
| Attacker contract | 0x61b0dAD9628D3e644eB560a5c9B0F960430E3A75 (original on-chain executor) |
| Attack tx | 0x770bc9a1f7c32cb63a5002b9ceb5c7994cd3af0fc6b2309cb32d3c46f629daa0 |
| Loss | ~$1.4M — 17.0 WBTC (1,700,000,000 at 8 decimals) drained from a single approving user |
| Bug class | vuln/dependency/unsafe-external-call · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-Ekubo_exp/Ekubo_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-Ekubo_exp" (rewrite)

Ekubo is a singleton-style concentrated-liquidity DEX (the "all the tokens live in one Core contract" design, like Uniswap V4). All interactions happen inside a flash-accounting lock: you call Core.lock(), the Core calls you back at locked(...), and inside that window you may withdraw(token, recipient, amount) (which *adds* debt) and pay(token) (which *erases* debt). At the end of the lock the Core asserts every token debt nets to zero. The fatal detail is in how pay() decides how much credit you earned: pay() credits the locker for any increase in the Core's own balance — it never checks *who* paid. So inside payCallback the locker can satisfy the payment with WBTC.transferFrom(victim, Core, amount), draining a third party who happens to have an active WBTC allowance to the router. The locker then keeps the amount of WBTC it had already withdrawn to its own address. Debt nets to zero, the lock passes, and the victim is short the funds. The attack contract simply loops this 85 times, each iteration pulling 0.2 WBTC from the victim and forwarding it to the attacker EOA, for a total th

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-Ekubo_exp`: loss ~$1.4M — 17.0 WBTC (1,700,000,000 at 8 decimals) drained from a single approving user; date Ethereum mainnet / 2026-05 (forked at the attack tx).
- Registry classes: `vuln/dependency/unsafe-external-call · vuln/logic/missing-check`.
