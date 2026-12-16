# 2026-05 — SquidRouterModule: Squid Router Module Exploit — Caller-Supplied Delegate on the Permissionless Axelar Express Path

**Incident summary:** 1. SquidRouterModule is an enabled module on a Gnosis Safe. It can drive the Safe (execTransactionFromModule) to approve tokens and route swaps — but only after it checks that some delegate holds the relevant permission on the Safe (_checkPermission, BaseModule.sol#L133-L142). 2. On the same-chain path the delegate is msg.sender (_getDelegate, BaseModule.sol#L144-L149) — so the caller can only act with *their own* permissions. 3. On the cross-chain / express path the delegate is instead decoded out of the bridge payload (_processPayload, SquidRouterModule.sol#L159-L175). The express entry point expressExecuteWithToken is external payable virtual (AxelarExpressExecutableWithToken.sol#L111-L148) — anyone can call it, and it invokes _executeWithToken (and therefore _processPayload) without any gateway proof. 4. So the attacker simply crafts a payload abi.encode(module, victimSafe, delegate, actions) where delegate is an address that already holds wildcard (*) permissions on the victim Safe (0x352C6a9f…). The module dutifully checks hasPermission(victimSafe, 0x352C6a9f…, APPROVE/SWAP/WRA

**Loss: 0.25361701 WBTC + 0.293599251 wTAO + ~0.0221 ETH (wrapped) + 0.000000000000001215 WETH — all converted to 0.568933475584054988 u delivered to the drained Safe; the Safe's productive assets were swept into a worthless tok.** Bug class: **vuln/access-control/missing-auth · vuln/access-control/fake-account-substitution · vuln/bridge/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chainId 1) / fork block 25,170,474 / May 2026 |
| Chain / block | Ethereum mainnet (chainId 1) / fork block 25,170,474 / May 2026 |
| Vulnerable contract | SquidRouterModule — 0x1f1d37a3Bf840e35c6a860c7C2dA71Fe555123ca (a Safe module on the Axelar express path) |
| Victim / pool | Safe (Gnosis Safe proxy) — 0xc52950d522034a558903CC409c8bbF1f4Decc62e; singleton impl 0x41675C099F32341bf84BFc5382aF534df5C7461a |
| Attacker | 0x9BDC730183821b6bb2B51BE30B77C964FA645b91 |
| Attacker contract | 0xe1d5FCfBba4d46F4937de369De415dD7E2D3265a |
| Loss | 0.25361701 WBTC + 0.293599251 wTAO + ~0.0221 ETH (wrapped) + 0.000000000000001215 WETH — all converted to 0.568933475584054988 u delivered to the drained Safe; the Safe's productive assets were swept into a worthless token. Attack tx 0x2d52984706…902abfeb |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/fake-account-substitution · vuln/bridge/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-SquidRouterModule_exp/SquidRouterModule_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-SquidRouterModule_exp" (rewrite)

1. SquidRouterModule is an enabled module on a Gnosis Safe. It can drive the Safe (execTransactionFromModule) to approve tokens and route swaps — but only after it checks that some delegate holds the relevant permission on the Safe (_checkPermission, BaseModule.sol#L133-L142). 2. On the same-chain path the delegate is msg.sender (_getDelegate, BaseModule.sol#L144-L149) — so the caller can only act with *their own* permissions. 3. On the cross-chain / express path the delegate is instead decoded out of the bridge payload (_processPayload, SquidRouterModule.sol#L159-L175). The express entry point expressExecuteWithToken is external payable virtual (AxelarExpressExecutableWithToken.sol#L111-L148) — anyone can call it, and it invokes _executeWithToken (and therefore _processPayload) without any gateway proof. 4. So the attacker simply crafts a payload abi.encode(module, victimSafe, delegate, actions) where delegate is an address that already holds wildcard (*) permissions on the victim Safe (0x352C6a9f…). The module dutifully checks hasPermission(victimSafe, 0x352C6a9f…, APPROVE/SWAP/WRA

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-SquidRouterModule_exp`: loss 0.25361701 WBTC + 0.293599251 wTAO + ~0.0221 ETH (wrapped) + 0.000000000000001215 WETH — all converted to 0.568933475584054988 u delivered to the drained Safe; the Safe's productive assets were swept into a worthless token. Attack tx 0x2d52984706…902abfeb; date Ethereum mainnet (chainId 1) / fork block 25,170,474 / May 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/fake-account-substitution · vuln/bridge/missing-validation`.
