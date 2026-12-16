# 2023-09 — Heavens Gate (HATE): `stake`/`unstake` call permissionless `rebase()` whose surplus is split pro-rata by *current* circulating sHATE — flash-borrow ~90% of HATE, stake to become the dominant sHATE holder, `unstake` triggers a fresh rebase that inflates your sHATE before redemption, loop it: ~7.85 ETH

**Incident summary:** **`HATEStaking`** (`0x8EBd6c7D2B79CA4Dc5FBdEc239a8Bb0F214212b8`, Solidity v0.8.19, optimizer disabled) is an OlympusDAO staking fork; `sHATE` (`0xf829d7014Db17D6DCe448bE958c7e4983cdb1F77`) is a rebasing share token whose displayed balance is `gons / _gonsPerFragment`. Two flaws compose: (1) **`rebase()` is reachable permissionlessly** — both `stake` and `unstake` call it (lines 59, 69) and it fires whenever the epoch has ended (line 79), no keeper restriction; (2) **the rebase reward is split pro-rata by current circulating sHATE** — `epoch.distribute` is the surplus HATE held by the staking contract over circulating sHATE (89-96), so a staker who momentarily owns nearly all circulating sHATE captures almost the entire distribution.

Attack (Ethereum mainnet, blocks **18,069,528** and **18,071,199**, **5 Sept 2023**, txs `0xe28ca1f43036f4768776805fb50906f8172f75eba3bf1d9866bcd64361fda834` and `0x8e1b0ab098c4cc5f632e00b0842b5f825bbd15ded796d4a59880bb724f6c5372`; attacker EOA `0x6ce9fa08f139f5e48bc607845e57efe9aa34c9f6`, contracts `0x8faa53a742fc732b04db4090a21e955fe5c230be` and `0x38702e5c98ba4ad4b786d5a075a5c74694cd616d`; HATE/WETH pair `0x738dab4AF8D21b7aafb73545D79D3B4831eE79dA`):
1. flash-borrows ~90% of the pool's HATE, `stake`s it → dominant sHATE holder;
2. `unstake`s — forcing a fresh `rebase()` that inflates the attacker's sHATE **before** it is read back and redeemed 1:1 for HATE;
3. loops `stake → unstake` to harvest every accrued/freshly minted distribution;
4. dumps surplus HATE into the pair (6.451 WETH + 1.394 WETH), repays → **~7.85 ETH (~$13K)**.

**Loss: ~$13K (~7.85 ETH).** Bug class: **OlympusDAO-fork rebase accounting flaw — permissionless `rebase()` + index inflation lets a flash-loan-dominated staker mint redeemable `sHATE` out of accrued rebase rewards**.

| Field | Value |
|---|---|
| Date | Sept 5, 2023 (blocks **18,069,528** & **18,071,199**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contracts | `HATEStaking` `0x8EBd6c7D2B79CA4Dc5FBdEc239a8Bb0F214212b8`; `sHATE` `0xf829d701…1F77` (v0.8.19, opt off) |
| Victim pool | HATE/WETH pair `0x738dab4AF8D21b7aafb73545D79D3B4831eE79dA` |
| Attacker | EOA `0x6ce9fa08…c9f6` / contracts `0x8faa53a7…30be`, `0x38702e5c…616d` |
| Attack txs | `0xe28ca1f4…d834`, `0x8e1b0ab0…5372` |
| Loss | **~7.845 WETH (~$13K)** |
| Bug class | Permissionless rebase + pro-rata capture |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HeavensGate_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HeavensGate_exp" (rewrite)

Flash ~90% HATE → stake → `unstake()` rebase inflates sHATE → redeem → loop → **7.845 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-HeavensGate_exp` forks Ethereum at block **18,069,528**:

- PoC: 6.451 + 1.394 WETH across two txs ≈ **7.845 WETH**.
- Registry notes: classes `vuln/logic/reward-calculation · vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
