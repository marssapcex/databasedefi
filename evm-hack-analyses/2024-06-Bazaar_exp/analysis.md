# 2024-06 — Bazaar (Blast): its `BazaarVaultBlast.exitPool(poolId, sender, recipient, request)` has **no authorization check linking `sender` to `msg.sender`** (the real Balancer gates via `_authenticateFor(sender)`) — name a victim LP as `sender` and yourself as `recipient`: burn their 850M BPT and take 392.37 WETH + 880.5M RYOLO: ~$1.4M

**Incident summary:** Bazaar is a Blast launchpad deploying **Liquidity Bootstrapping Pools** modeled on Balancer V2. **`BazaarVaultBlast`** (`0xefb4e3Cc438eF2854727A7Df0d0baf844484EdaB`, Solidity v0.7.6, optimizer 200) is a **minimal re-implementation** of the Balancer V2 `IVault` interface, custodying pool reserves in `poolBalances[poolId][token]` and exposing `joinPool` / `exitPool` / `swap` (src_lbp_BazaarVault.sol). Its **`exitPool(poolId, sender, recipient, request)`** (lines 186-209) takes a `sender` (whose BPT shares are burned) and a `recipient` (who receives the redeemed underlying) — and applies **no authorization check at all linking `sender` to `msg.sender`**. In genuine Balancer V2 the Vault gates `exitPool` with `_authenticateFor(sender)` (requiring `msg.sender == sender` or an approved relayer); this fork dropped that guard and has **no relayer/approval/authorizer mechanism whatsoever**. The pool (`BazaarLBP`, a Balancer `LiquidityBootstrappingPool` fork, ERC20 BPT, hooks `onlyVault`) implements `onExitPool` and does the weighted math.

Attack (Blast, fork at **4,619,716**, **June 2024**, tx `0x7fdd140f7631f62d62f7256ee4a38af51a4723ad5d66adc9b9685bf78f750f2d`; attacker EOA `0x3cf5B87726Af770c94494E886d2A69c42A203884`, contract `0xd31c7a22f4e6f928f1d4adabbc08c7bf88a3e402`; WETH/RYOLO LBP `0xdC4A9779D6084C1ab3e815B67eD5e6780cCF4d90`, poolId `0xdc4a9779…00000001`; victim LP `0xb66585C4E460D49154D50325CE60aDC44bc900E9`):
1. calls `vault.exitPool(poolId, victim, payable(attacker), EXACT_BPT_IN_FOR_TOKENS_OUT(850_000_000e18))`;
2. the pool's `onExitPool` burns **850,000,000 BPT** from the victim (~99.87% of totalSupply ≈851,132,949 BPT) and computes the proportional redemption;
3. the Vault transfers **392.368916743742801361 WETH** and **880,539,680.499 RYOLO** straight to the attacker — the victim's entire LP position in one call; ~**$1.4M** total incident.

**Loss: ~$1.4M (392.37 WETH + 880.5M RYOLO).** Bug class: **missing access control / broken authorization — `exitPool` redeems another address's pool shares without consent**.

| Field | Value |
|---|---|
| Date | June 2024 (fork **4,619,716**) |
| Chain / block | Blast |
| Vulnerable contract | `BazaarVaultBlast` `0xefb4e3Cc438eF2854727A7Df0d0baf844484EdaB` (v0.7.6) |
| Victim pool / LP | LBP `0xdC4A9779D6084C1ab3e815B67eD5e6780cCF4d90`; BPT holder `0xb66585C4…00E9` |
| Attacker | EOA `0x3cf5B877…3884` / contract `0xd31c7a22…e402` |
| Attack tx | `0x7fdd140f7631f62d62f7256ee4a38af51a4723ad5d66adc9b9685bf78f750f2d` |
| Loss | **+392.37 WETH + 880.5M RYOLO** |
| Bug class | Unauthorized `exitPool` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bazaar_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bazaar_exp" (rewrite)

`exitPool(poolId, victim, attacker, EXACT_BPT_IN)` → burn 850M victim BPT → take pool tokens.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-Bazaar_exp` forks Blast at block **4,619,716**:

- PoC: 392.368916743742801361 WETH + 880,539,680.499 RYOLO (tx `0x7fdd140f…0f2d`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
