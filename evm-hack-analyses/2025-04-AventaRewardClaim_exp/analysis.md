# 2025-04 — Aventa / IntelliQuant (ETH): `claim(user)` pays a reward sized from **`IntelliQuant.balanceOf(user)` read at call time** — not a snapshot — and the only auth is `require(user == msg.sender)`: deploy fresh helpers, buy IntelliQuant, call `claim()`, dump both: ~16.0M AVENTA (~3.9 ETH)

**Incident summary:** **`AventaRewardClaim`** (`0x33B860FC7787e9e4813181b227EAfFa0Cada4C73`, Ethereum, v0.8.19, optimizer 200) distributes **AVENTA** (`0xd964…3F02`) rewards; the owner (`0x3B06…A5D3`) pre-approves the contract to spend AVENTA — that approval is the reward pool. **IntelliQuant** (`0x31Bd…CdA7B`) is an ERC20 paired with WETH on a Uniswap V2 pool (`0x60C8…6186`). `claim(user)` is authorized only by `require(user == msg.sender)`, and the amount it pays is **`IntelliQuant.balanceOf(user)` read at call time** — not a staked/snapshot balance — so freshly funded addresses each draw a reward (reward calculation from a spot, attacker-controllable token balance). `getClaimableAmount(user)` was supposed to compute a time-vested dividend (25% one-time bonus at launch plus linear accrual, capped), but the payout basis is the live balance.

Attack (Ethereum mainnet, block **22,358,982**, **2025-04-27**, tx `0x59446b1f58457c83d18864bbfaa8930c9438da33017ad41f08397cf79a8c63e5`; attacker EOA `0x7c982E93d6B1eDE9626A84EbeafBC42e5991Dee8`, contract `0x0cdAa461D9D60Ef84Ded453Fa1fbD3E2916F9016`):
1. deploys **12 helper contracts**; each needs only ~0.01 ETH of flash-borrowed WETH to seed an IntelliQuant purchase;
2. `claim(user)` for each helper, sized to the helper's live IntelliQuant balance;
3. sells IntelliQuant and AVENTA, repays the flash;
4. ~**16,019,528 AVENTA** (~16.0M) claimed, monetised to **~3.9 ETH** by the PoC batch.

**Loss: ~16.0M AVENTA (~3.9 ETH).** Bug class: **reward claim payout read from the claimer's live, open-market token balance; authorization only `user == msg.sender`, so fresh addresses each draw a reward**.

| Field | Value |
|---|---|
| Date | 2025-04-27 (block **22,358,982**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `AventaRewardClaim` `0x33B860FC7787e9e4813181b227EAfFa0Cada4C73` (v0.8.19) |
| Attacker | EOA `0x7c982E93…1Dee8` / contract `0x0cdAa461…9016` |
| Attack tx | `0x59446b1f58457c83d18864bbfaa8930c9438da33017ad41f08397cf79a8c63e5` |
| Loss | **~16.0M AVENTA (~3.9 ETH)** |
| Bug class | Live-balance reward claim |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-AventaRewardClaim_exp/AventaRewardClaim_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "AventaRewardClaim_exp" (rewrite)

Deploy helpers → buy IntelliQuant → `claim(user)` for each → sell both → ~16M AVENTA (~3.9 ETH).

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-AventaRewardClaim_exp` forks Ethereum at block **22,358,982**:

- PoC: 12 helpers; ~16,019,528 AVENTA → ~3.9 ETH (tx `0x59446b1f…63e5`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/oracle/spot-price · vuln/access-control/broken-logic`.
