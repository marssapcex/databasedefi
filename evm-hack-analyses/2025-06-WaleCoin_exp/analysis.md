# 2025-06 — WAL-E Coin (BSC): `RewardsChain.initialize(address)` on the TransparentUpgradeableProxy **has no guard** — re-take ownership, point `router`/`pair` at attacker code, then `triggerZeusBuyback()` drains the proxy's 1.4154 BNB

**Incident summary:** WAL-E Coin (`$WAL-E`, BSC) is a "dividend + buyback" BEP-20 (`RewardsChain` impl, v0.8.0, optimizer 200) behind an ERC-1967 **TransparentUpgradeableProxy** (`0x67CEa5e25903c3022eBAF99E67e1898f1De6a75E`, proxy v0.8.2; `Auth` base with `owner` + `authorizations`; `onlyOwner` etc.). The implementation performs **all its setup inside a single public `initialize(address)`** that has **no guard (`initializer`/`onlyOwner` for re-init)** — any caller can call it again on the live proxy: re-take `owner`, re-point `router`/`pair` at attacker-controlled code, and unlock privileged functions such as `triggerZeusBuyback` (tax-and-redistribute swaps accumulated fees for BNB and triggers buyback; missing auth / incorrect state transition / upgradeable-contract bug).

Attack (BSC, block **51,488,106**, **2025-06**, tx `0xa3607a9db9ef422f19d341f728f5eaff3514358b7fe7d46aaf5de059ca67cd64`; attacker EOA `0xc49F2938327aa2cDc3F2f89Ed17b54B3671f05dE`, contract `0x07a86AB86C58B894C3722fA8C69065320fAE8883`):
1. deploys a fake "router" contract (`WaleCoinAttack`) and calls `WALE_COIN.initialize(attackContract)` — becomes the new `owner` **and** the new `router` (and pair);
2. calls `triggerZeusBuyback` — the proxy executes the attacker router path and sends out its **1.415367204023272901 BNB** balance;
3. profit **1.415367204023272901 BNB (~$430)**.

**Loss: 1.4154 BNB (~$430).** Bug class: **unguarded `initialize(address)` on an upgradeable-proxy implementation lets any caller re-take ownership and point the router/pair at attacker-controlled code**.

| Field | Value |
|---|---|
| Date | 2025-06 (block **51,488,106**) |
| Chain / block | BSC |
| Vulnerable contract | WAL-E Coin proxy `0x67CEa5e25903c3022eBAF99E67e1898f1De6a75E` (impl RewardsChain v0.8.0) |
| Attacker | EOA `0xc49F2938…05dE` / contract `0x07a86AB8…8883` |
| Attack tx | `0xa3607a9db9ef422f19d341f728f5eaff3514358b7fe7d46aaf5de059ca67cd64` |
| Loss | **1.415367204023272901 BNB (~$430)** |
| Bug class | Re-initializable proxy |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-WaleCoin_exp/WaleCoin_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "WaleCoin_exp" (rewrite)

`initialize(attackContract)` → owner+router hijacked → `triggerZeusBuyback()` → 1.4154 BNB out of proxy.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-WaleCoin_exp` forks BSC at block **51,488,106**:

- PoC: proxy held 1.415367204023272901 BNB; drained after `initialize` + `triggerZeusBuyback` (tx `0xa3607a9d…cd64`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/dependency/upgradeable-contract`.
