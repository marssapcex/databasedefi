# 2025-03 — Yzi AI (YziAI) (BSC): `transferFrom` has a hidden rug branch — `if (msg.sender == manager && amount == 1199002345)` → `_mint(address(this), supply * 10000)`, approve the router, then `swapExactTokensForETH` of `balanceOf(to) * 1000` to the manager: the pool pays out its whole 376.07 WBNB

**Incident summary:** **`YziLabs`** ("Yzi AI", YziAI, `0x7fDfF64Bf87bad52e6430BDa30239bD182389Ee3`, BSC, Solidity v0.8.26, optimizer off, 1,000,000,000e18 supply) presents as a standard `ERC20 + Ownable + ERC20Permit` token whose only non-standard logic is an overridden **`transferFrom`** (`token (5).sol`:44-75) with a `traders` allow-list and a `tx.origin == manager` fast-path — plus a **booby-trapped branch**: `if (msg.sender == manager && amount == 1199002345) { ... }` (line 45). When the contract's own `manager` (deployer EOA) calls `transferFrom` with the magic amount: (1) it **mints itself 10,000× the whole supply** — `_mint(address(this), supply * 10000)` (line 46), 1e31 YziAI; (2) **approves PancakeRouter for 100,000× supply** (47); (3) **dumps `balanceOf(to) * 1000`** of the fresh tokens into the pool via `swapExactTokensForETH`, proceeds to `manager` (52-58). With `to` = the pair, `balanceOf(to)` is the pool's own YziAI reserve (~26.67M), ×1000 = ~26.67B tokens — ~1,000× pool depth. Classic deployer rug-pull backdoor (centralization / hidden mint-and-dump).

Attack (BSC, block **47,838,545**, **2025-03-27**, tx `0x4821392c0b27a4acc952ff51f07ed5dc74d4b67025c57232dae44e4fef1f30e8`; attacker EOA = `manager` `0x63FC3fF98De8d5cA900e68E6c6F41a7CA949c453`; pair `0xb53C43dEbCdB1055620d17D0d3aE3cc63eCe0919`):
1. calls `transferFrom(pair, …, 1199002345)` from the manager EOA;
2. the hidden branch mints 1e31 YziAI to the contract, approves the router and swaps `26.67M × 1000` tokens for ETH to the manager;
3. the pool pays out essentially **all of its 376.45 WBNB** → **+376.072148 BNB (≈ $222K)**; no flash loan, no second contract.

**Loss: ~376.07 BNB (~$222K).** Bug class: **malicious / rug-pull backdoor — privileged hidden mint-and-dump path inside the ERC20 `transferFrom` override**.

| Field | Value |
|---|---|
| Date | 2025-03-27 (block **47,838,545**) |
| Chain / block | BSC |
| Vulnerable contract | `YziLabs` `0x7fDfF64Bf87bad52e6430BDa30239bD182389Ee3` (v0.8.26) |
| Victim pool | YziAI/WBNB pair `0xb53C43dEbCdB1055620d17D0d3aE3cc63eCe0919` |
| Attacker | EOA (= `manager`) `0x63FC3fF9…c453` |
| Attack tx | `0x4821392c0b27a4acc952ff51f07ed5dc74d4b67025c57232dae44e4fef1f30e8` |
| Loss | **+376.072148 BNB (~$222K)** |
| Bug class | Hard-coded `manager` backdoor |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-YziAIToken_exp/YziAIToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "YziAIToken_exp" (rewrite)

`manager` calls `transferFrom(…, 1199002345)` → mint 10000× supply → swap `poolBalance × 1000` → 376 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-YziAIToken_exp` forks BSC at block **47,838,545**:

- PoC: **+376.072148 BNB** (~$222K) (tx `0x4821392c…30e8`).
- Registry notes: classes `vuln/access-control/centralization · vuln/access-control/missing-auth`.
