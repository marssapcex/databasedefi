# 2025-04 — tCDP (ETH): its hand-rolled ERC-20 `transferFrom(from, to, value)` debits **`_allowed[msg.sender][to]`** instead of the standard `_allowed[from][msg.sender]` — self-approve the attack contract, then `transferFrom(holder, attackContract, balance)` spends your own infinite allowance to move any holder's tokens: 2.02 ETH

**Incident summary:** **tCDP** ("Tokenized CDP", `0xdA4c9Ee8373fd1095379a3Dd457A0c78968AaF03`, Ethereum, `v0.5.16`, optimizer 200, `pragma ^0.5.12`) is a tokenized leveraged-ETH product: the contract holds a Compound position (cETH collateral, cDAI debt) sized to a target ratio, mints tCDP (`mint`, ~380), burns (`burn`, 414-438: `tokenToRepay = amount * debt / totalSupply`, `tokenToDraw = amount * collateral / totalSupply`). Its **hand-rolled ERC-20** (lines 39-122, predating OZ patterns) has a broken `transferFrom`: instead of `require(_allowed[from][msg.sender] >= value)` + `_allowed[from][msg.sender] -= value`, it **debits `_allowed[msg.sender][to]`** — the wrong allowance slot (incorrect order of operations / broken logic). So anyone who has set the recipient's allowance to infinite can move any other holder's tokens.

Attack (Ethereum mainnet, block **22,364,243**, **2025-04**, tx `0x9879031462b16dbf063377c4a8e5b043662576a9a3fb282c5a656953ad00684e`; attacker EOA `0xd49Cb0924F871bCFd78EA4187d9E6Bd943f85D98`, contract `0xC3D478F039125c536bC3c3eFBaEac7c1a15BcB1B`):
1. self-approves: `tCDP.approve(attackContract, type(uint256).max)` → `_allowed[attackContract][attackContract] = max`;
2. calls `transferFrom(holder, attackContract, holder.balance)` — the contract checks/debits `_allowed[attackContract][attackContract]` (infinite) instead of the holder's allowance;
3. sweeps holders' tCDP (floating supply ~2.11 tCDP), burns it for the underlying Compound cETH/cDAI;
4. net **~2.02 ETH** after the 0.1 ETH seed.

**Loss: ~2.02 ETH.** Bug class: **custom ERC-20 `transferFrom` debits the wrong allowance slot (`_allowed[msg.sender][to]`)**.

| Field | Value |
|---|---|
| Date | 2025-04 (block **22,364,243**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | tCDP `0xdA4c9Ee8373fd1095379a3Dd457A0c78968AaF03` (v0.5.16) |
| Attacker | EOA `0xd49Cb092…5D98` / contract `0xC3D478F0…cB1B` |
| Attack tx | `0x9879031462b16dbf063377c4a8e5b043662576a9a3fb282c5a656953ad00684e` |
| Loss | **~2.02 ETH** |
| Bug class | Wrong-slot allowance debit |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-tcdp_exp/tcdp_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "tcdp_exp" (rewrite)

Self-approve → `transferFrom(holder, attacker, bal)` debits own allowance → burn for cETH/cDAI → 2.02 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-tcdp_exp` forks Ethereum at block **22,364,243**:

- PoC: floating supply ~2.11 tCDP; **~2.02 ETH** net (tx `0x98790314…684e`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/access-control/broken-logic`.
