# 2026-06 — TOPBPool: TOP Exploit — Aragon Instant-Execution Governance Self-Mint + Balancer BPool Drain

**Incident summary:** 1. TOP governance is built on Aragon: an AppProxyUpgradeable-fronted Voting app whose execution scripts run with the TokenManager's MINT_ROLE, plus a TokenManager exposing mint(receiver, amount) with no per-call amount cap. 2. A vote passes the instant the yea-stake crosses supportRequiredPct of the vote's *snapshot* voting power — Voting._canExecute returns true immediately if yea / votingPower > supportRequiredPct, regardless of whether the voting window is still open (Voting.sol#L2152-L2155). There is no timelock between approval and execution: _vote calls _unsafeExecuteVote in the very same transaction (Voting.sol#L2120-L2123). 3. The attacker's historical contract already held 8,192.000001 TOP against a 16,384 TOP snapshot supply (output.txt:1620-1621, output.txt:1647-1648) — i.e. 50.0000…% of the snapshot. With supportRequiredPct configured below 50%, that single stake is enough to pass any vote alone. 4. Through TokenManager.forward (a token-holder forwarder) the attacker created a Voting vote whose execution script calls TokenManager.mint(attacker, 10e9 TOP), then immediately

**Loss: 944.195477215074054197 WETH (~944.20 WETH) drained from the Balancer TOP/WETH BPool; attacker net profit 944.240475423275038145 WETH (output.txt:1540-1542).** Bug class: **vuln/governance/timelock-bypass · vuln/governance/proposal-manipulation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,279,891 / Jun 2026 |
| Chain / block | Ethereum mainnet / 25,279,891 / Jun 2026 |
| Vulnerable contract | Aragon Voting impl 0xb935c3d80229d5d92f3761b17cd81dc2610e3a45 (front proxy 0xB501d26BA74eaB601576B62617Cf41042bEf6865) + TokenManager impl 0xde3a93028f2283cc28756b3674bd657eafb992f4 (front proxy 0x3ac1856376C25A7AeBBAd1C2A10db63b5dbB7306) |
| Victim / pool | Balancer BPool TOP/WETH — 0x0fa3E014fA2E751F78e53Dca766faC2223327329 |
| Attacker | 0xff8eF7bC455a57e5893232203052Ce0232b39Fa2 |
| Attacker contract | 0x25c68C44A96518294f5B47D758f98309c6729A21 |
| Attack tx | 0x967aa34c69b7775c718545c7f94d92e965eb5fc553c0f27f6f1a9c65c93ac156 |
| Loss | 944.195477215074054197 WETH (~944.20 WETH) drained from the Balancer TOP/WETH BPool; attacker net profit 944.240475423275038145 WETH (output.txt:1540-1542) |
| Bug class | vuln/governance/timelock-bypass · vuln/governance/proposal-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-TOPBPool_exp/TOPBPool_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-TOPBPool_exp" (rewrite)

1. TOP governance is built on Aragon: an AppProxyUpgradeable-fronted Voting app whose execution scripts run with the TokenManager's MINT_ROLE, plus a TokenManager exposing mint(receiver, amount) with no per-call amount cap. 2. A vote passes the instant the yea-stake crosses supportRequiredPct of the vote's *snapshot* voting power — Voting._canExecute returns true immediately if yea / votingPower > supportRequiredPct, regardless of whether the voting window is still open (Voting.sol#L2152-L2155). There is no timelock between approval and execution: _vote calls _unsafeExecuteVote in the very same transaction (Voting.sol#L2120-L2123). 3. The attacker's historical contract already held 8,192.000001 TOP against a 16,384 TOP snapshot supply (output.txt:1620-1621, output.txt:1647-1648) — i.e. 50.0000…% of the snapshot. With supportRequiredPct configured below 50%, that single stake is enough to pass any vote alone. 4. Through TokenManager.forward (a token-holder forwarder) the attacker created a Voting vote whose execution script calls TokenManager.mint(attacker, 10e9 TOP), then immediately

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-TOPBPool_exp`: loss 944.195477215074054197 WETH (~944.20 WETH) drained from the Balancer TOP/WETH BPool; attacker net profit 944.240475423275038145 WETH (output.txt:1540-1542); date Ethereum mainnet / 25,279,891 / Jun 2026.
- Registry classes: `vuln/governance/timelock-bypass · vuln/governance/proposal-manipulation`.
