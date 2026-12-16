# 2024-03 — Unizen aggregator: `swap(bytes, bytes)` lets the caller embed **arbitrary calldata** in the route and executes it **as the proxy itself** — craft `transferFrom(victim, aggregator, allowance)` against the standing approvals thousands of users granted: the aggregator pulls the victim's DMTR and forwards it to the attacker

**Incident summary:** Unizen's aggregator proxy (`0xd3f64BAa732061F8B3626ee44bab354f854877AC`, OpenZeppelin `TransparentUpgradeableProxy`, Solidity v0.8.2, delegatecalling impl `0xA051Fc7D38bAa0ace811ad9DE4E9f7024e5d8A30` — unverified; upgraded from `0x97b8210D…`) exposes a `swap(bytes, bytes)` entry point (selector `0x1ef29a02`) that lets the caller embed **arbitrary calldata** under a "route" field. The aggregator blindly executes that calldata **as itself** — and every external call made "by the proxy" runs with the proxy's identity, so any `transferFrom` against an allowance granted to the proxy succeeds. Thousands of users had pre-approved the Unizen aggregator to spend their tokens; the attacker only needs to point the aggregator at someone who already set an allowance, name the amount, and collect the tokens.

Attack (Ethereum mainnet, block **19,393,769**, **Mar 13, 2024**, tx `0x923d1d63a1165ebd3521516f6d22d015f2e1b4b22d5dc954152b6c089c765fcd`; attacker EOA `0x2aD8aed847e8d4D3da52AaBB7d0f5c25729D10df`; victim approver `0x7feAeE6094B8B630de3F7202d04C33f3BDC3828a`; DMTR `0x51cB253744189f11241becb29BeDd3F1b5384fdB`):
1. calls `swap` with a route whose `customData` is `transferFrom(0x7feA…3828a → 0xd3f64B, 40,435,797,665,369,649,910)` — exactly the victim's standing allowance (40.4358 DMTR);
2. the aggregator pulls them and `transfer`s 40.44 DMTR to the attacker, emitting a `Swapped` event as if it were a legitimate trade (victim balance 62,802.23 → 62,761.85 DMTR; residual allowance 10 wei; attacker sent only 1 wei of ETH);
3. repeated across many victims/tokens for a reported **~$2.1M** total.

**Loss: ~$2.1M total (PoC 40.44 DMTR).** Bug class: **arbitrary external `call` with user-controlled calldata (confused-deputy / arbitrary-call via `swap`)**.

| Field | Value |
|---|---|
| Date | Mar 13, 2024 (block **19,393,769**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Unizen proxy `0xd3f64BAa732061F8B3626ee44bab354f854877AC` (impl `0xA051Fc7D…8A30`) |
| Victim token | DMTR `0x51cB253744189f11241becb29BeDd3F1b5384fdB` |
| Attacker | EOA `0x2aD8aed8…10df` |
| Attack tx | `0x923d1d63a1165ebd3521516f6d22d015f2e1b4b22d5dc954152b6c089c765fcd` |
| Loss | **~$2.1M** (PoC 40.44 DMTR) |
| Bug class | Arbitrary-call via `swap` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UnizenIO_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UnizenIO_exp" (rewrite)

`swap` route executes `transferFrom(victim, aggregator, allowance)` → forwards to attacker.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-UnizenIO_exp` forks Ethereum at block **19,393,769**:

- PoC: 40,435,797,665,369,649,910 DMTR (1 victim) (tx `0x923d1d63…5fcd`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/input-validation/missing`.
