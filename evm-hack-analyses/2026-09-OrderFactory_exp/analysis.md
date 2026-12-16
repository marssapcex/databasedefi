# 2026-09 — OrderFactory: Order factory — permissionless createOrderForBuyer sets attacker as seller and aborts the buyer's ETH

**Incident summary:** The factory's order-creation entry (selector 0xbde886fc, name unknown — factory unverified) lets any caller create an order "for" a buyer. It checks getState(buyer) == 1 (active request) and does not check msg.sender == buyer, take a buyer signature/nonce, or validate the attacker-supplied seller. The factory then: 1. Pulls the buyer's full ETH balance out of the Account System into a freshly CREATE'd order proxy. 2. Writes the attacker-chosen seller into the order's privileged slot. The attacker (as that seller) calls order.abort(attacker). Authorization is against the seller slot, so it passes and forwards all of the proxy's ETH. One tx, five buyers, 20.247 ETH. Matching the rest of the ~24.7 ETH incident (other txs) is unnecessary for the bug. This looks like an OTC / structured-order product: buyers lock a request (getState==1) and an amount in an Account System; a factory materializes an order proxy when matched with a seller. The security assumption is that only the buyer (or a signed quote) can bind a seller. The implementation binds whatever seller the *caller* passes. abort(

**Loss: Incident ~24.7 ETH. This tx: 20.247 ETH from 5 buyers (10.05 + 5.05 + 3.05 + 1.547 + 0.55) output.txt.** Bug class: **vuln/access-control/missing-auth · vuln/access-control/missing-signer · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,933,638 / 2026-09-09 |
| Chain / block | Ethereum / fork 25,933,638 / 2026-09-09 |
| Vulnerable contract | Order factory (unverified) 0xa27BCD590195b2A9BDc29379De4F040b2D8066e0 |
| Attacker | 0x77071d2bbd8f3c296c8cd7d0abd21bc172420cda via helper 0xde26cf7c… |
| Attack tx | 0x201c7a9b4114c76fcda2b5de5d765505f4c5f7c194dddf505043501de6cbbb1a (block 25,933,639) |
| Loss | Incident ~24.7 ETH. This tx: 20.247 ETH from 5 buyers (10.05 + 5.05 + 3.05 + 1.547 + 0.55) output.txt |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/missing-signer · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-OrderFactory_exp/OrderFactory_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-OrderFactory_exp" (rewrite)

The factory's order-creation entry (selector 0xbde886fc, name unknown — factory unverified) lets any caller create an order "for" a buyer. It checks getState(buyer) == 1 (active request) and does not check msg.sender == buyer, take a buyer signature/nonce, or validate the attacker-supplied seller. The factory then: 1. Pulls the buyer's full ETH balance out of the Account System into a freshly CREATE'd order proxy. 2. Writes the attacker-chosen seller into the order's privileged slot. The attacker (as that seller) calls order.abort(attacker). Authorization is against the seller slot, so it passes and forwards all of the proxy's ETH. One tx, five buyers, 20.247 ETH. Matching the rest of the ~24.7 ETH incident (other txs) is unnecessary for the bug. This looks like an OTC / structured-order product: buyers lock a request (getState==1) and an amount in an Account System; a factory materializes an order proxy when matched with a seller. The security assumption is that only the buyer (or a signed quote) can bind a seller. The implementation binds whatever seller the *caller* passes. abort(

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-OrderFactory_exp`: loss Incident ~24.7 ETH. This tx: 20.247 ETH from 5 buyers (10.05 + 5.05 + 3.05 + 1.547 + 0.55) output.txt; date Ethereum / fork 25,933,638 / 2026-09-09.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/missing-signer · vuln/logic/missing-check`.
