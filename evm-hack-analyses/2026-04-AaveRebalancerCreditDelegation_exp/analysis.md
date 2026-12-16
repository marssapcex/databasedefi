# 2026-04 — AaveRebalancerCreditDelegation: sAVAX Rebalancer arbitrary-call drains victim credit delegation — permissionless target/data execution from a delegated Aave borrower

**Incident summary:** The "sAVAX Rebalancer" (0x7A7b…a8C9) is a contract that helps users grow their leveraged Aave V3 sAVAX position. To do so it borrows WAVAX from Aave on behalf of the user, swaps it to sAVAX, and re-supplies the sAVAX as collateral. Users authorize this by calling approveDelegation(rebalancer, type(uint256).max) on the WAVAX VariableDebtToken — i.e. they grant the rebalancer *unlimited* WAVAX borrowing power against their Aave account. This is the protocol's intended design and it is fine *if* the rebalancer only ever borrows on behalf of the caller. The flaw is that the rebalancer exposes an entry point (selector 0xb2a13230, decoded as rebalance(uint256 amount, address target, bytes data, bool flag)) that, after performing its own small borrow, executes target.call(data) verbatim from the rebalancer's own address — with no access control on target/data and no constraint that the call reference the caller's own Aave account. Because Aave's Pool.borrow(asset, amount, mode, 0, onBehalfOf) honors the *caller's* (here: the rebalancer's) delegation from *any* delegator, an attacker simply

**Loss: 6,999.99 WAVAX (~7,000 AVAX) [output.txt:1565].** Bug class: **vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call**.

| Field | Value |
|---|---|
| Date | Avalanche / 83,324,252 / 2026-04 |
| Chain / block | Avalanche / 83,324,252 / 2026-04 |
| Vulnerable contract | sAVAX Rebalancer — 0x7A7bAB45363Efb0394Ff27bfA29bb7C0534cA8C9 |
| Victim / pool | 7,000.000000000000000001 [output.txt:1564] |
| Attacker | 0xf59dc5521f191bcb53a9bcbd1654be81b72ee96f |
| Attacker contract | 0xe44EEa4C6C2085D590A4a6BeA01CF83E87A37bE5 |
| Attack tx | 0xaaa1b2e561738399af890dde2b18252b698e9b0ae7c8430fdd855f426835001b |
| Loss | 6,999.99 WAVAX (~7,000 AVAX) [output.txt:1565] |
| Bug class | vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-AaveRebalancerCreditDelegation_exp/AaveRebalancerCreditDelegation_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-AaveRebalancerCreditDelegation_exp" (rewrite)

The "sAVAX Rebalancer" (0x7A7b…a8C9) is a contract that helps users grow their leveraged Aave V3 sAVAX position. To do so it borrows WAVAX from Aave on behalf of the user, swaps it to sAVAX, and re-supplies the sAVAX as collateral. Users authorize this by calling approveDelegation(rebalancer, type(uint256).max) on the WAVAX VariableDebtToken — i.e. they grant the rebalancer *unlimited* WAVAX borrowing power against their Aave account. This is the protocol's intended design and it is fine *if* the rebalancer only ever borrows on behalf of the caller. The flaw is that the rebalancer exposes an entry point (selector 0xb2a13230, decoded as rebalance(uint256 amount, address target, bytes data, bool flag)) that, after performing its own small borrow, executes target.call(data) verbatim from the rebalancer's own address — with no access control on target/data and no constraint that the call reference the caller's own Aave account. Because Aave's Pool.borrow(asset, amount, mode, 0, onBehalfOf) honors the *caller's* (here: the rebalancer's) delegation from *any* delegator, an attacker simply

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-AaveRebalancerCreditDelegation_exp`: loss 6,999.99 WAVAX (~7,000 AVAX) [output.txt:1565]; date Avalanche / 83,324,252 / 2026-04.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call`.
