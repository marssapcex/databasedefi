# 2026-06 — BYToken: BY Token Exploit — Permissionless triggerAutoBurn() Pool-Reserve Drain

**Incident summary:** BYToken is a deflationary token whose _autoBurn() routine, when the token contract's own balance is insufficient, burns BY tokens directly out of the AMM pair's balance and then calls pair.sync() (contracts_core_BYToken.sol:195-198). This is an *un-compensated* removal of one side of the pool's reserves — it deletes BY from the pair without any matching WBNB outflow, then forces the pair to accept the reduced balance as its new reserve. That single operation breaks the constant-product invariant x·y = k in the attacker's favor. Crucially, this routine is reachable through the permissionless triggerAutoBurn() (:209-211) — anyone can call it, anytime the daily interval has elapsed. The attacker: 1. Corners the pool's BY (buys 6.31M of 6.44M BY and throws it away to the router), shrinking the pool's BY reserve down to ≈ the *fixed* burn amount. 2. Donates WBNB to push the pool's WBNB reserve over the 40,000 WBNB trading-enable threshold so trading auto-activates. 3. Buys 62,868 BY for itself, fine-tuning the pool to hold exactly the burn amount. 4. Calls triggerAutoBurn() — the 1%-of-su

**Loss: ~$87,402 — 146.60 WBNB drained from the BY/WBNB PancakeSwap pair.** Bug class: **vuln/access-control/missing-auth · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | BSC / 102,329,719 / June 4, 2026 |
| Chain / block | BSC / 102,329,719 / June 4, 2026 |
| Vulnerable contract | BYToken — 0x6f50cffEcd4e00EcF7E442774C08c089450B62Ca |
| Victim / pool | BY/WBNB pair — 0x1F358e18e0DB68FF33C2319C8DaD328eDF9B7059 |
| Attacker | 0x047547A4fa4a67C1032d249B49EC1a79c0460BAD |
| Attacker contract | 0xc08106a36BfA9CFad264F0d64fC45B93543485Ec |
| Attack tx | 0xe31c681eee764fb94b1b6bda3bbb0e4f25acb129c19040b9f58ad30541980979 |
| Loss | ~$87,402 — 146.60 WBNB drained from the BY/WBNB PancakeSwap pair |
| Bug class | vuln/access-control/missing-auth · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-BYToken_exp/BYToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-BYToken_exp" (rewrite)

BYToken is a deflationary token whose _autoBurn() routine, when the token contract's own balance is insufficient, burns BY tokens directly out of the AMM pair's balance and then calls pair.sync() (contracts_core_BYToken.sol:195-198). This is an *un-compensated* removal of one side of the pool's reserves — it deletes BY from the pair without any matching WBNB outflow, then forces the pair to accept the reduced balance as its new reserve. That single operation breaks the constant-product invariant x·y = k in the attacker's favor. Crucially, this routine is reachable through the permissionless triggerAutoBurn() (:209-211) — anyone can call it, anytime the daily interval has elapsed. The attacker: 1. Corners the pool's BY (buys 6.31M of 6.44M BY and throws it away to the router), shrinking the pool's BY reserve down to ≈ the *fixed* burn amount. 2. Donates WBNB to push the pool's WBNB reserve over the 40,000 WBNB trading-enable threshold so trading auto-activates. 3. Buys 62,868 BY for itself, fine-tuning the pool to hold exactly the burn amount. 4. Calls triggerAutoBurn() — the 1%-of-su

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-BYToken_exp`: loss ~$87,402 — 146.60 WBNB drained from the BY/WBNB PancakeSwap pair; date BSC / 102,329,719 / June 4, 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
