# 2026-04 — SquidMulticallAllowanceDrain: Squid SquidMulticall Exploit — Arbitrary-Target Default Call Turns an Approved Multicall into a Universal transferFrom Proxy

**Incident summary:** 1. SquidMulticall.run(Call[] calls) (contracts_router_SquidMulticall.sol#L18-L48) is a fully permissionless entry point: it iterates over a caller-supplied array of Call structs and, for each one, executes call.target.call{value: call.value}(call.callData) (#L45) with no restriction on target and no restriction on callData. 2. The CallType.Default branch performs no transformation at all on the call — it does not prepend msg.sender, does not rewrite the calldata, and does not validate the target. Whatever bytes the caller hands in are forwarded verbatim to whatever address the caller names. 3. SquidMulticall is an aggregator router that countless users approve with unlimited allowances so it can move their ERC-20 tokens during cross-chain swaps. The victim here had set the ETH allowance to type(uint256).max (output.txt:37-38). 4. The attacker therefore submitted a single Default call whose target is the Binance-Peg ETH token and whose callData is transferFrom(victim, attacker, 1e18) (selector 0x23b872dd, output.txt:45). Because the *caller of transferFrom is SquidMulticall itself* —

**Loss: 1.0 ETH (Binance-Peg ETH, 0x2170…33F8) drained from the victim in the reproduced transaction; per the public report ~$800K of cross-chain approvals were at risk and ~$512K was later rescued. Drained asset: Binance-Peg Et.** Bug class: **vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth · vuln/logic/missing-allowance**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork block 91,122,249 / April 2026 |
| Chain / block | BSC (chainId 56) / fork block 91,122,249 / April 2026 |
| Vulnerable contract | SquidMulticall — 0xaD6Cea45f98444a922a2b4fE96b8C90F0862D2F4 (BSC) |
| Victim / pool | Approver EOA 0xaCc0c1f672B03B9a5fED4535f840f09B85f40E98 — granted type(uint256).max ETH allowance to SquidMulticall |
| Attacker | 0xe02b595ca69d8d3e120043536e6e76caea385a82 |
| Attacker contract | 0x101c6e9f62554ddd3a32f395c655e20512ab321d |
| Attack tx | 0x81d0c429ee7eae19d8c4d9d797dbd3828279060096e703b11cca739c9b1301e9 |
| Loss | 1.0 ETH (Binance-Peg ETH, 0x2170…33F8) drained from the victim in the reproduced transaction; per the public report ~$800K of cross-chain approvals were at risk and ~$512K was later rescued. Drained asset: Binance-Peg Ethereum Token |
| Bug class | vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth · vuln/logic/missing-allowance |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-SquidMulticallAllowanceDrain_exp/SquidMulticallAllowanceDrain_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-SquidMulticallAllowanceDrain_exp" (rewrite)

1. SquidMulticall.run(Call[] calls) (contracts_router_SquidMulticall.sol#L18-L48) is a fully permissionless entry point: it iterates over a caller-supplied array of Call structs and, for each one, executes call.target.call{value: call.value}(call.callData) (#L45) with no restriction on target and no restriction on callData. 2. The CallType.Default branch performs no transformation at all on the call — it does not prepend msg.sender, does not rewrite the calldata, and does not validate the target. Whatever bytes the caller hands in are forwarded verbatim to whatever address the caller names. 3. SquidMulticall is an aggregator router that countless users approve with unlimited allowances so it can move their ERC-20 tokens during cross-chain swaps. The victim here had set the ETH allowance to type(uint256).max (output.txt:37-38). 4. The attacker therefore submitted a single Default call whose target is the Binance-Peg ETH token and whose callData is transferFrom(victim, attacker, 1e18) (selector 0x23b872dd, output.txt:45). Because the *caller of transferFrom is SquidMulticall itself* —

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-SquidMulticallAllowanceDrain_exp`: loss 1.0 ETH (Binance-Peg ETH, 0x2170…33F8) drained from the victim in the reproduced transaction; per the public report ~$800K of cross-chain approvals were at risk and ~$512K was later rescued. Drained asset: Binance-Peg Ethereum Token; date BSC (chainId 56) / fork block 91,122,249 / April 2026.
- Registry classes: `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth · vuln/logic/missing-allowance`.
