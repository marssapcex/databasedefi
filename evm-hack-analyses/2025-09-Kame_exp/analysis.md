# 2025-09 — Kame Aggregator (Sei): `swap()` performs `params.executor.call(params.executeParams)` with **zero validation** of target or calldata — set executor = USDC and calldata = `transferFrom(victim, attacker, balance)` to spend ~830 users' standing approvals: ~$1.32M (PoC leg 18,167.88 USDC)

**Incident summary:** Kame's `AggregationRouter` (`0x14bb98581Ac1F1a43fD148db7d7D793308Dc4d80`, Sei pacific-1 chainid 1329, Solidity ^0.8, OZ Ownable + SafeERC20) exposes `swap((address,address,uint256,address,bytes,bytes))` (selector `0xc4b87069`) which, to run a user's swap, forwards tokens to "an executor" and then performs a **single fully attacker-supplied low-level call**: `(bool success, bytes memory returnData) = params.executor.call{value: msg.value}(params.executeParams);`. **Neither `params.executor` nor `params.executeParams` is validated, allow-listed, or constrained** (unsafe external call / missing validation). Aggregator routers are approved by users so they can pull funds — hundreds of Kame users had left unlimited/residual ERC-20 approvals — so the router can be weaponized as a **confused deputy**: call `swap` with `executor = USDC` (or the canonical Multicall `0xcA11bde05977b3631167028862bE2a173976CA11` to batch many victims) and `executeParams = transferFrom(victim, attacker, victimBalance)`; the router is `msg.sender`, the approval is honored, the balance lands in the attacker's hands.

Attack (Sei, block **167,791,783**, **September 2025**, tx `0x6150ec6b2b1b46d1bcba0cab9c3a77b5bca218fd1cdaad1ddc7a916e4ce792ec`; attacker EOA `0xd43d0660601e613f9097d5c75cd04ee0c19e6f65`; PoC victim `0x9A9F47F38276f7F7618Aa50Ba94B49693293Ab50` held a residual USDC approval; USDC on Sei `0xe15fC38F6D8c56aF07bbCBe3BAf5708A2Bf42392`):
1. calls `swap` with executor = USDC and `executeParams` = `transferFrom(victim, attacker, balance)`;
2. the router executes it as the approved spender;
3. PoC drains **18,167.88 USDC** from one victim; the full incident drained **~$1,324,535 across ~830 users** (~$968K later recovered by team + white hats). No swap, no liquidity manipulation, no flash loan.

**Loss: ~$1,324,535 (~$968K recovered); PoC leg 18,167.88 USDC.** Bug class: **arbitrary external call / unvalidated executor → approval theft (`transferFrom` abuse)**.

| Field | Value |
|---|---|
| Date | September 2025 (block **167,791,783**) |
| Chain / block | Sei (pacific-1, chainid 1329) |
| Vulnerable contract | `AggregationRouter` `0x14bb98581Ac1F1a43fD148db7d7D793308Dc4d80` |
| Vulnerable function | `swap(...)` selector `0xc4b87069` |
| Victim (PoC) | `0x9A9F47F38276f7F7618Aa50Ba94B49693293Ab50` |
| Token drained | USDC `0xe15fC38F6D8c56aF07bbCBe3BAf5708A2Bf42392` |
| Attacker | EOA `0xd43d0660…6f65` (executor = Multicall) |
| Attack tx | `0x6150ec6b2b1b46d1bcba0cab9c3a77b5bca218fd1cdaad1ddc7a916e4ce792ec` |
| Loss | **~$1,324,535 (~830 users); PoC 18,167.88 USDC** |
| Bug class | Unvalidated `executor.call` approval theft |

## Sources (analysis articles)

1. **Registry write-up** — `2025-09-Kame_exp/Kame_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Kame_exp" (rewrite)

`swap()` → `executor.call(executeParams)` unvalidated → executor = Multicall, data = `transferFrom(victim, attacker, balance)` → ~830 approvals drained, ~$1.32M.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-09-Kame_exp` targets Sei block **167,791,783** (live fork unavailable — reconstruction from PoC, runtime bytecode and post-mortem):

- PoC: **18,167.88 USDC** from one victim; incident **~$1,324,535** (~$968K recovered) (tx `0x6150ec6b…92ec`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/logic/missing-validation`.
