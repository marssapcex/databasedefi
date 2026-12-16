# 2023-02 — SwapX: unverified `swapX(path, amountIn, …, payer)` pulls `path[0]` from a caller-nominated third-party `payer` via `transferFrom` and sends output to the same payer — anyone can spend a victim's unlimited BUSD allowance: 14 victims drained (~119,481 BUSD), attacker realises 386.60 WBNB

**Incident summary:** **SwapX**'s router `0x6D8981847Eb3cc2234179d0F0e72F6b6b2421a01` (unverified — the same mis-coded `swapX` family as LaunchZone) exposes `swapX` (selector `0x4f1f05bc`): a multi-hop swap along `path` (here `BUSD → WBNB → DND`) that pulls `amountIn` of `path[0]` from the **`payer` argument** via `transferFrom` and sends the final output token to **`payer` as well**. Because victims had granted SwapX an **unlimited BUSD allowance**, anyone can iterate a `victims[]` list and spend each victim's entire BUSD balance by passing the victim as `payer`.

Attack (BSC, block **26,023,088**, Feb 2023, tx `0x3ee23c1585474eaa4f976313cafbc09461abb781d263547c8397788c68a00160`; attacker PoC `ContractTest` `0x7FA9385b…1496`): 14 of 16 `victims[]` entries are drained of a combined **~119,481 BUSD** (2 skipped for zero allowance); the BUSD converts BUSD→WBNB in the BUSD/WBNB pair `0xaCAac9311b0096E04Dfe96b6D87dec867d3883Dc`, then WBNB→DND in the WBNB/DND pair `0xA6C26b72d76a7BcF663c7A1146cad6bc4Cd6157f`, loading that pair's WBNB reserve from 40,728 wei to **~386.6 WBNB**. The attacker separately mints itself 1,000,000 DND (PoC `deal`) and dumps it via the legitimate BiswapRouter02 DND→WBNB, pulling out the full **386.596681900124632581 WBNB**.

**Loss: ~119,481 BUSD drained from 14 victim EOAs; attacker realises 386.596681900124632581 WBNB (incident reported ~$1M class across the wider attack).** Bug class: **unverified swap-router logic flaw — a multi-hop `swapX` debits a caller-nominated third party via `transferFrom` and credits output to a caller-chosen recipient, so anyone with a victim's standing `approve(swapX, …)` can spend it**.

| Field | Value |
|---|---|
| Date | Feb 2023 (block **26,023,088**) |
| Chain / block | BSC |
| Vulnerable contract | SwapX router `0x6D8981847Eb3cc2234179d0F0e72F6b6b2421a01` (unverified) — `swapX` (`0x4f1f05bc`) |
| Victims | 16 pre-approving EOAs (14 drained, 2 zero allowance) |
| Paired pools | BUSD/WBNB `0xaCAac9311b0096E04Dfe96b6D87dec867d3883Dc`; WBNB/DND `0xA6C26b72d76a7BcF663c7A1146cad6bc4Cd6157f` |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` |
| Attack tx | `0x3ee23c1585474eaa4f976313cafbc09461abb781d263547c8397788c68a00160` |
| Loss | **~119,481 BUSD drained; 386.5967 WBNB attacker profit** |
| Bug class | Unverified `swapX` spends third-party `payer` allowance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SwapX_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SwapX_exp" (rewrite)

SwapX's unverified `swapX` (selector `0x4f1f05bc`) pulls `path[0]` from the `payer` parameter and pays output to the same payer. With 14 victims' unlimited BUSD allowances, the attacker drained **~119,481 BUSD**, routed it BUSD→WBNB→DND loading the WBNB/DND pair to **386.6 WBNB**, then dumped 1M free-minted DND through BiswapRouter02 to pull out **386.596681900124632581 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-SwapX_exp` forks BSC at block **26,023,088**:

- PoC: 14× `swapX(payer=victim)` → 119,481 BUSD → BUSD/WBNB → WBNB/DND → 1M DND dump → **386.596681900124632581 WBNB** (tx `0x3ee23c15…0160`).
- Registry notes: DND v0.7.6 opt 200; BiswapRouter02 v0.6.6; classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
