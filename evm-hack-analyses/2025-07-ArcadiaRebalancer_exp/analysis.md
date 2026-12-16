# 2025-07 — Arcadia RebalancerSpot (Base): unvalidated `swapData` reaches `SwapLogic._swapViaRouter`'s **arbitrary `router.call(data)`** with `msg.sender == Rebalancer` (the victim Account's Asset Manager) — make the Account's flashAction ship its LP to you: ~197.72 WETH (part of ~$2.5–3.6M)

**Incident summary:** Arcadia Accounts are composable margin vaults; users may grant Asset Managers (rebalancers, compounders) permission to call `flashAction`, which can withdraw assets, run external logic and redeposit. `RebalancerSpot` (`0xC729213B9b72694F202FeB9cf40FE8ba5F5A4509`, Base, Solidity 0.8.22) rebalances Uniswap V3/Slipstream CL positions: an initiator registered via `setAccountInfo` by the Account owner calls `rebalance(account, …, swapData)` → stores `account`, builds `actionData`, calls `IAccount(account).flashAction(address(this), actionData)` → Account withdraws the LP NFT to the Rebalancer → `executeAction` burns/optionally swaps/mints. **The flaw: when `swapData` is non-empty, `SwapLogic._swapViaRouter` decodes an arbitrary `swapData` blob and performs a raw `router.call(data)`** — with `msg.sender == Rebalancer`, the Account's trusted Asset Manager — **no validation of the target router or calldata** (missing input validation / unsafe external call / broken logic / missing validation).

Attack (Base, fork block **32,881,498**, **Jul 15 2025**, tx `0x06ce76eae6c12073df4aaf0b4231f951e4153a67f3abc1c1a547eb57d1218150` (attack block **32,881,499**); attacker EOA `0x0fa54E967a9CC5DF2af38BAbC376c91a29878615`, contract `0x6250DFD35ca9eee5Ea21b5837F6F21425BEe4553`; victim Arcadia Account `0x9529E5988ceD568898566782e88012cf11C3Ec99`, account impl `0xbea2B6d45ACaF62385877D835970a0788719cAe1`; a fake/dummy account `0xa6c64642b546026c768d3c20ab9d2bcbbad88712`):
1. gets itself registered/uses a dummy account to satisfy the initiator path;
2. supplies `swapData` that decodes to a call stealing the victim Account's assets via the Rebalancer's `router.call`;
3. primary victim drained: **≈197.72 WETH**; total incident **~$2.5–3.6M** across txs (~1,203 ETH bridged).

**Loss: ≈197.72 WETH (this PoC); ~$2.5–3.6M total.** Bug class: **unvalidated `swapData` → arbitrary low-level `router.call(data)` with `msg.sender == Rebalancer`**.

| Field | Value |
|---|---|
| Date | 2025-07-15 (fork block **32,881,498**) |
| Chain / block | Base |
| Vulnerable contract | `RebalancerSpot` `0xC729213B9b72694F202FeB9cf40FE8ba5F5A4509` (0.8.22) |
| Victim Account | `0x9529E5988ceD568898566782e88012cf11C3Ec99` |
| Attacker | EOA `0x0fa54E96…8615` / contract `0x6250DFD3…4553` |
| Attack tx | `0x06ce76eae6c12073df4aaf0b4231f951e4153a67f3abc1c1a547eb57d1218150` |
| Loss | **≈197.72 WETH primary; ~$2.5–3.6M total** |
| Bug class | Arbitrary router.call via swapData |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-ArcadiaRebalancer_exp/ArcadiaRebalancer_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ArcadiaRebalancer_exp" (rewrite)

Malicious `swapData` → `router.call(data)` as Rebalancer → flashAction drains victim Account's ~197.72 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-ArcadiaRebalancer_exp` forks Base at block **32,881,498**:

- PoC: primary victim **≈197.72 WETH**; campaign ~$2.5–3.6M (~1,203 ETH bridged) (tx `0x06ce76ea…8150`).
- Registry notes: classes `vuln/input-validation/missing · vuln/dependency/unsafe-external-call · vuln/access-control/broken-logic · vuln/logic/missing-validation`.
