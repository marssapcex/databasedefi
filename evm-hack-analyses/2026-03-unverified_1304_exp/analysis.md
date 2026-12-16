# 2026-03 — unverified_1304: Old CheckoutPool Bridge Operator (_ALLOW_ALL_) — permissionless bridge() routed an ERC-4337 paymaster into draining CheckoutPool's USDC exce…

**Incident summary:** CheckoutPool is an ERC-4337 (account abstraction) payments pool: users register a "checkout" (a desired on-chain payment, e.g. pay 85,730 USDC to a recipient), lock up funds, and the pool later executes the payment via the EntryPoint under a CheckoutPaymaster that is allowed to spend pool excess to top up the portion above what the checkout holds. A separate, legacy "Bridge Operator Contract" (BOC) was used historically to relay deposits to the paymaster. The bug is that the old BOC (0x1304…c01A) still had its _ALLOW_ALL_ flag set to true and its bridge(address depositAddress, BridgeParams calldata) function enforced no effective caller authorization — anyone could call it. Worse, the CheckoutPaymaster still treated the old BOC as a whitelisted operator (isOperatorAllowed(OLD_BOC) == true). bridge() would take an arbitrary BridgeParams.target / callData and CALL it; the attacker pointed target = CheckoutPaymaster with callData = activateAndCall(CheckoutPool, execute(depositAddress, userOp)). Because the old BOC is an accepted paymaster operator, CheckoutPaymaster.activateAndCall trus

**Loss: 85,730 USDC (85,729 from CheckoutPool._POOL_EXCESS_ + 1 USDC held by the checkout).** Bug class: **vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Polygon (chainId 137) / block 84,291,586 / 2026-03 |
| Chain / block | Polygon (chainId 137) / block 84,291,586 / 2026-03 |
| Vulnerable contract | Old CheckoutPool Bridge Operator (BOC) — 0x13046f513802de93f3fc48f0cdb2cb7df22ec01a (unverified) |
| Attacker | 0x6ff2be5d0e5b3974a818731e3ff6eeec8cd9d970 |
| Attacker contract | 0x9a5fe6e6a27f7eace0782b89e6b216849d871e4f |
| Attack tx | 0x957bcfa47657a198b683feb455f7957e8e6d912b5584a5af510f4ff8a41f4f5a |
| Loss | 85,730 USDC (85,729 from CheckoutPool._POOL_EXCESS_ + 1 USDC held by the checkout) |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-unverified_1304_exp/unverified_1304_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-unverified_1304_exp" (rewrite)

CheckoutPool is an ERC-4337 (account abstraction) payments pool: users register a "checkout" (a desired on-chain payment, e.g. pay 85,730 USDC to a recipient), lock up funds, and the pool later executes the payment via the EntryPoint under a CheckoutPaymaster that is allowed to spend pool excess to top up the portion above what the checkout holds. A separate, legacy "Bridge Operator Contract" (BOC) was used historically to relay deposits to the paymaster. The bug is that the old BOC (0x1304…c01A) still had its _ALLOW_ALL_ flag set to true and its bridge(address depositAddress, BridgeParams calldata) function enforced no effective caller authorization — anyone could call it. Worse, the CheckoutPaymaster still treated the old BOC as a whitelisted operator (isOperatorAllowed(OLD_BOC) == true). bridge() would take an arbitrary BridgeParams.target / callData and CALL it; the attacker pointed target = CheckoutPaymaster with callData = activateAndCall(CheckoutPool, execute(depositAddress, userOp)). Because the old BOC is an accepted paymaster operator, CheckoutPaymaster.activateAndCall trus

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-unverified_1304_exp`: loss 85,730 USDC (85,729 from CheckoutPool._POOL_EXCESS_ + 1 USDC held by the checkout); date Polygon (chainId 137) / block 84,291,586 / 2026-03.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/logic/missing-check`.
