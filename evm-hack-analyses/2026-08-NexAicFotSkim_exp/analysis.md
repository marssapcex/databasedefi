# 2026-08 — NexAicFotSkim: NEX/AIC FoT Skim — Router Double-Transfer + Sell Fee Lets skim() Empty the Pair

**Incident summary:** 1. NEX is a fee-on-transfer token with a 6% dao sell fee when the recipient is an AMM pair, and a special branch that is meant to skip fees when either side of the transfer is the Pancake router (contracts_flatten_nexus_nex.sol:1720-1743). 2. The router branch calls super._transfer and then falls through into the unconditional final super._transfer — there is no return. Every transfer that touches the router therefore moves the amount twice. 3. The attacker flash-borrows the USDC/AIC pair's AIC reserve, buys NEX on NEX/AIC, then donates NEX into the pair sized so the after-fee credit equals (pair NEX balance − 1). 4. They call pair.skim(pancakeRouter). Skim tries to send the excess NEX to the router; the double-transfer bug sends it twice, emptying the pair's NEX balance down to 1 wei. sync() freezes reserve0 ≈ 1, reserve1 ≈ full AIC. 5. Leftover NEX is sold with a direct pair.swap against that near-zero NEX reserve, draining essentially the entire AIC side. After repaying the flash loan, remaining AIC is routed AIC → USDC → BNB for 32.361267289208020008 BNB. Bug: the isRouter branch

**Loss: ~32.36 BNB (~$19.1K) (32361267289208020008 wei) — exact match to the live attack tx.** Bug class: **vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BSC / 113,782,391 (pre-attack) · attack mined in 113,782,392 / 2026-08-03 |
| Chain / block | BSC / 113,782,391 (pre-attack) · attack mined in 113,782,392 / 2026-08-03 |
| Vulnerable contract | NEX (fee-on-transfer ERC20) — 0xaE04AE29bdB7aB7Eb249d3aFa7Bc3D37564e8Cf9 |
| Victim / pool | PancakeV2 NEX/AIC — 0x974C0078740480aE830D379fDB8d5f441C9dDC75 |
| Attacker | 0xC3cB0872C42BFA5EB3B0258D7EEA2cCaF6a49475 |
| Attacker contract | 0x29977d9B8a888B17BFfA2958b003956a5E8BE69A (deployed in the attack tx) |
| Attack tx | 0x905cc861bcc525d3a8e699583943831b97500bbac11c92dc20ed6edbddd69f87 |
| Loss | ~32.36 BNB (~$19.1K) (32361267289208020008 wei) — exact match to the live attack tx |
| Bug class | vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-NexAicFotSkim_exp/NexAicFotSkim_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-NexAicFotSkim_exp" (rewrite)

1. NEX is a fee-on-transfer token with a 6% dao sell fee when the recipient is an AMM pair, and a special branch that is meant to skip fees when either side of the transfer is the Pancake router (contracts_flatten_nexus_nex.sol:1720-1743). 2. The router branch calls super._transfer and then falls through into the unconditional final super._transfer — there is no return. Every transfer that touches the router therefore moves the amount twice. 3. The attacker flash-borrows the USDC/AIC pair's AIC reserve, buys NEX on NEX/AIC, then donates NEX into the pair sized so the after-fee credit equals (pair NEX balance − 1). 4. They call pair.skim(pancakeRouter). Skim tries to send the excess NEX to the router; the double-transfer bug sends it twice, emptying the pair's NEX balance down to 1 wei. sync() freezes reserve0 ≈ 1, reserve1 ≈ full AIC. 5. Leftover NEX is sold with a direct pair.swap against that near-zero NEX reserve, draining essentially the entire AIC side. After repaying the flash loan, remaining AIC is routed AIC → USDC → BNB for 32.361267289208020008 BNB. Bug: the isRouter branch

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-NexAicFotSkim_exp`: loss ~32.36 BNB (~$19.1K) (32361267289208020008 wei) — exact match to the live attack tx; date BSC / 113,782,391 (pre-attack) · attack mined in 113,782,392 / 2026-08-03.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation · vuln/logic/missing-check`.
