# 2025-08 — Beefy ZapRouter (Arbitrum): the direct `executeOrder` path checks only `msg.sender == order.user` (attacker-controlled) but lets the caller supply **arbitrary `Step.target` + `Step.data`** — set a Step targeting a mooToken with `transferFrom(victim, attacker, amount)` and the router executes it as itself, spending victim allowances: 5,561.6 mooTokens (~$6,585)

**Incident summary:** Beefy's `BeefyZapRouter` (`0xf49F7bB6F4F50d272A0914a671895c4384696E5A`, Arbitrum, `v0.8.19`, optimizer 1,000,000 runs) is a generic "zap" router: `Order` (Input[]/Output[]/Relay) + `Route`/`Step[]` (`{ target, value, data, tokens[] }` low-level-called). There are two execution paths: the indirect Permit2 path (`executeOrder(permitBatch, order, signature, route)` verifying a signature via `permitWitnessTransferFrom`), and the **direct path**, which **only checks `msg.sender == order.user` but lets the caller supply arbitrary `Step.target` + `Step.data`**. Since `order.user` is attacker-controlled and equals `msg.sender`, the authorization check is trivially satisfied; `_executeOrder → _executeSteps` loops over the Steps and calls `target.call(data)` **as the router itself** — an arbitrary external call that can spend allowances granted to the router (missing validation / missing check / unsafe external call).

Attack (Arbitrum, block **368,133,328**, **2025-08**, tx `0x536463212dfcdf99616b8fda50795bc8374b07b0cddc505da431f37786d1f857`; attacker EOA `0x3c6184f4Ee527600Dcc0163cCC47dedd110A6101`, contract `0x398A526582dA473750d22e3FE1e3344638865ac0`):
1. submits a direct order (`order.user = msg.sender`) whose route has two Steps: `target` = Beefy vault mooToken, `data` = `transferFrom(victim, attackerHelper, amount)`;
2. the router executes those calls as itself, spending the victims' mooToken allowances;
3. steals **2,782.482** vault-A mooTokens + **2,779.111** vault-B mooTokens from two victims (~**$6,584.95**).

**Loss: ~$6,584.95 (5,561.6 mooTokens).** Bug class: **direct-execution path of `executeOrder` only checks `msg.sender == order.user` but lets the caller supply arbitrary `Step.target` + `Step.data`**.

| Field | Value |
|---|---|
| Date | 2025-08 (block **368,133,328**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `BeefyZapRouter` `0xf49F7bB6F4F50d272A0914a671895c4384696E5A` (v0.8.19) |
| Attacker | EOA `0x3c6184f4…6101` / contract `0x398A5265…5ac0` |
| Attack tx | `0x536463212dfcdf99616b8fda50795bc8374b07b0cddc505da431f37786d1f857` |
| Loss | **~$6,584.95 (5,561.6 mooTokens)** |
| Bug class | Arbitrary Step calls via self-user path |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-BeefyZapRouter_exp/BeefyZapRouter_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BeefyZapRouter_exp" (rewrite)

Direct `executeOrder(user=self)` with Steps calling mooToken `transferFrom(victim, attacker)` → router spends allowances → mooTokens stolen.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-BeefyZapRouter_exp` forks Arbitrum at block **368,133,328**:

- PoC: 2,782.482 vault-A mooTokens + 2,779.111 vault-B mooTokens (~$6,584.95) (tx `0x53646321…f857`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/logic/missing-check · vuln/dependency/unsafe-external-call`.
