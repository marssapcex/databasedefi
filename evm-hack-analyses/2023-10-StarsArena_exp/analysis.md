# 2023-10 — Stars Arena: `buyShares` sends the subject fee by raw AVAX `call` **before** writing the buyer's share-count state — in that callback call the permissionless weight setter `0x5632b2e4(91000000000,…)` (its guard checks the not-yet-written share length), then `sellShares(self, 1)` grosses 274,332.968 AVAX: 266,102.97 AVAX (~$2.9M) from 1 AVAX

**Incident summary:** Stars Arena (proxy `0xA481B139a1A654cA19d2074F174f17D7534e8CeC`, logic `0x8aF92C23a169B58c2E5AC656D8D8a23FC725080f`, unverified, Solidity v0.8.9, opt 200) is a friend.tech-style shares market on Avalanche: `buyShares` collects AVAX, splits a subject fee and protocol/referrer fee, forwards them via **raw AVAX `call`**, refunds overpayment, and **then** increments the buyer's share balance. The fatal ordering (check-effects-interaction violation): the fee `call` hands control to the attacker **before the share-count state is written**, and the guard on the permissionless weight setter **`0x5632b2e4(uint256,uint256,uint256,uint256)`** — which checks the caller's recorded share length is zero — passes **only because `buyShares` hasn't written that state yet**.

Attack (Avalanche C-Chain, fork block **36,136,405**, **October 7, 2023**, tx `0x4f37ffecdad598f53b8d5a2d9df98e3c00fbda4328585eb9947a412b5fe17ac5`; attacker EOA `0xa2ebf3fcd757e9be1e58b643b6b5077d11b4ad7a`, contract `0x7f283edc5ec7163de234e6a97fdfb16ff2d2c7ac`):
1. during the `buyShares` fee callback, calls `0x5632b2e4` with `91000000000` (hex `0x153005ce00`) for all four params — rewriting the four price-curve multiplier slots;
2. after the buy completes, the attacker holds **1 share** priced with the inflated weights;
3. `sellShares(self, 1)` → gross **274,332.968 AVAX**, **266,102.97278 AVAX** net to the attacker from a 1 AVAX start (~$2.9M).

**Loss: ~$2.9M (266,102.97 AVAX).** Bug class: **reentrancy via check-effects-interaction violation → price-curve weight manipulation**.

| Field | Value |
|---|---|
| Date | October 7, 2023 (fork block **36,136,405**) |
| Chain / block | Avalanche C-Chain |
| Vulnerable contract | Stars Arena proxy `0xA481B139a1A654cA19d2074F174f17D7534e8CeC` (logic `0x8aF92C23…080f`) |
| Attacker | EOA `0xa2ebf3fc…ad7a` / contract `0x7f283edc…c7ac` |
| Attack tx | `0x4f37ffecdad598f53b8d5a2d9df98e3c00fbda4328585eb9947a412b5fe17ac5` |
| Loss | **266,102.97 AVAX (~$2.9M)** |
| Bug class | Reentrancy in `buyShares` + weight setter |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *StarsArena_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "StarsArena_exp" (rewrite)

`buyShares` callback → `0x5632b2e4(91000000000,…)` → weight inflated → `sellShares(self,1)` → 274,332.968 gross → **266,102.97278 AVAX**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-StarsArena_exp` forks Avalanche at block **36,136,405**:

- PoC: sell gross **274,332.968**; final attacker balance **266,103.97278 AVAX** (tx `0x4f37ffec…7ac5`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/state-update`.
