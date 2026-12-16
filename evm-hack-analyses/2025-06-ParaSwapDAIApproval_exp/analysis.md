# 2025-06 — ParaSwap Augustus (ETH): `simpleSwap(SimpleData)` executes **arbitrary low-level calls to caller-supplied `callees` with caller-supplied `exchangeData`** in the router's own context — so those calls run *as the router*, whose DAI allowance lets DAI's `move(src, dst, wad)` pull any approver's balance to the attacker: 2,299 DAI

**Incident summary:** ParaSwap's `AugustusSwapper` proxy (`0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57`, Ethereum, `v0.7.5`, optimizer 1,000,000 runs) is a DEX aggregation router. Its `simpleSwap(SimpleData)` takes `fromToken`/`fromAmount` and executes an arbitrary list of swap-adapter calls on caller-supplied `callees` with caller-supplied `exchangeData` **in the router's own context** (missing auth / missing validation / unsafe external call). DAI's `move(src, dst, wad)` is an authorized transfer primitive that works when the caller is the token itself or when the caller has an allowance — and the router, being approved by a DAI holder via ParaSwap's `TokenTransferProxy` (`0x216B…fcae`), can move that holder's DAI. The router then measures `receivedAmount = destBalanceOf(augustus) − initialDestBalance` and forwards the *entire* new balance to the caller-chosen beneficiary.

Attack (Ethereum mainnet, block **22,778,354**, **2025-06-24**, tx `0xed5f932a136ef95b943951ce103b3edbe600bf2c2607edff7b6ea9ada35ca300`; attacker EOA `0x2D9a39de3e5227ff74B4cFC154B16Fd77614eE33`, contract `0x5b24Ff16Da6B75Cc1e18C9361d8DEaEaE5ea2F0F`; victim `0x1E0C22a1F39b6c7f36661297437e874ec31Fa0B1` had granted DAI allowance to ParaSwap's TokenTransferProxy):
1. builds a `SimpleData` whose `callees`/`exchangeData` invoke DAI's `move(victim, augustus, victimBalance)` — executed by the router itself, so the allowance authorizes it;
2. the router sees its DAI balance rise and forwards the whole amount to the attacker-chosen recipient;
3. **2,299.037 DAI** (2,298.68 USD) — the victim's full DAI balance.

**Loss: 2,299.037 DAI (~$2,298.68).** Bug class: **`simpleSwap` performs arbitrary low-level calls to caller-supplied `callees` with caller-supplied `exchangeData` in the router's own context**.

| Field | Value |
|---|---|
| Date | 2025-06-24 (block **22,778,354**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | ParaSwap `AugustusSwapper` proxy `0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57` (v0.7.5) |
| Victim | `0x1E0C22a1F39b6c7f36661297437e874ec31Fa0B1` (DAI approver) |
| Attacker | EOA `0x2D9a39de…eE33` / contract `0x5b24Ff16…2F0F` |
| Attack tx | `0xed5f932a136ef95b943951ce103b3edbe600bf2c2607edff7b6ea9ada35ca300` |
| Loss | **2,299.037 DAI (~$2,298.68)** |
| Bug class | Arbitrary callee/data in router context |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-ParaSwapDAIApproval_exp/ParaSwapDAIApproval_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ParaSwapDAIApproval_exp" (rewrite)

`simpleSwap` callee = DAI `move(victim, augustus, bal)` → router's allowance authorizes → forwarded to attacker → 2,299 DAI.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-ParaSwapDAIApproval_exp` forks Ethereum at block **22,778,354**:

- PoC: **2,299.037 DAI** / 2,298.68 USD drained (tx `0xed5f932a…a300`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call`.
