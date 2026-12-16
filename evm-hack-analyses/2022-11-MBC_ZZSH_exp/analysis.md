# 2022-11 — MBC / ZZSH: the public `swapAndLiquifyStepv1()` pushes the token contract's own accumulated fee USDT into the pair, so the attacker buys, stuffs the reserve with the protocol's fees, and sells back for 5,930.68 USDT

**Incident summary:** **MBC** (`0x4E87880A72f6896E7e0a635A5838fFc89b13bd17`) and **ZZSH** (`0xeE04a3f9795897fd74b7F04Bb299Ba25521606e6`) are two near-identical deflationary "fee-on-transfer" tokens (Solidity `^0.8.6`). Each charges a ~5–8% tax on swaps, and part of that tax (`ldxRate`, 4% for MBC) is collected **inside the token contract itself as the base asset (USDT)**, intended to later be paired with tokens and added to liquidity by an off-chain bot. The fatal flaw: the "add the accumulated fees to liquidity" routine — **`swapAndLiquifyStepv1()`** — is **`public` with no access control**. Anyone can call it at any time, and it unconditionally does `addLiquidity(USDT = USDT.balanceOf(this), token = balanceOf(this))` into the pool.

The attacker uses this as a one-shot reserve-stuffing primitive (BSC, fork block **23,474,460**, ~29 Nov 2022, tx `0xdc53a6b5bf8e2962cf0e0eada6451f10956f4c0845a3ce134ddb050365f15c86`; DODO DVM flash loan `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A`, 794,994 USDT, 0 fee):
1. **buy** ~150,000 USDT worth of the token — this (a) crashes the pool's token reserve, (b) inflates the pool's USDT reserve, and (c) **deposits the 4% `ldx` fee as ~8,910 USDT into the token contract's own balance**;
2. **call `swapAndLiquifyStepv1()`** — the contract pushes its accumulated ~8,910 USDT (plus a few tokens) into the pair via `addLiquidity` and the pair syncs; LP tokens go to the token owner, not the attacker, but the **reserve is now far more USDT-heavy than a fair swap would have left it**;
3. **sell** the token back — selling into the artificially-deepened USDT reserve returns **more USDT than was spent**.

Without step 2 the round-trip is a guaranteed loss (you pay the swap fee twice); step 2 turns it profitable by letting the attacker harvest the protocol's *own* accumulated fee USDT as if it were their own liquidity. The PoC nets **+5,615.25 USDT on MBC and +315.43 USDT on ZZSH = 5,930.68 USDT**, funded by a zero-fee DODO flash loan repaid in the same tx.

Victim pools: MBC/USDT pair `0x5b1Bf836fba1836Ca7ffCE26f155c75dBFa4aDF1`; ZZSH/USDT pair `0x33CCA0E0CFf617a2aef1397113E779E42a06a74A`. **Loss: 5,930.68 USDT** profit to the attacker (extracted across two identical tokens in one tx). Bug class: **missing access control on a state-mutating function (`swapAndLiquifyStepv1`) → AMM reserve manipulation**.

| Field | Value |
|---|---|
| Date | ~29 November 2022 (fork block **23,474,460**) |
| Chain / block | BSC |
| Vulnerable contracts | `MBC` `0x4E87880A72f6896E7e0a635A5838fFc89b13bd17`, `ZZSH` `0xeE04a3f9795897fd74b7F04Bb299Ba25521606e6` (Solidity ^0.8.6) — public `swapAndLiquifyStepv1()` |
| Victim pools | MBC/USDT `0x5b1Bf836fba1836Ca7ffCE26f155c75dBFa4aDF1`; ZZSH/USDT `0x33CCA0E0CFf617a2aef1397113E779E42a06a74A` |
| Flash-loan source | DODO DVM `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` (794,994 USDT, 0 fee) |
| Attack tx | `0xdc53a6b5bf8e2962cf0e0eada6451f10956f4c0845a3ce134ddb050365f15c86` |
| Loss | **5,930.68 USDT** (5,615.25 MBC + 315.43 ZZSH) |
| Bug class | Missing access control on `swapAndLiquifyStepv1()` → AMM reserve manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MBC_ZZSH_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MBC_ZZSH_exp" (rewrite)

`MBC` and `ZZSH` are near-identical deflationary fee-on-transfer tokens. Each charges a ~5–8% tax on swaps; part of that tax (`ldxRate`, 4% for MBC) is collected inside the token contract itself as USDT, intended to be paired and added to liquidity by an off-chain bot. **`swapAndLiquifyStepv1()`** is `public` with no access control and unconditionally does `addLiquidity(USDT = balanceOf(this), token = balanceOf(this))` into the pool.

1. **Buy** ~150,000 USDT worth of the token — crashes the pool's token reserve, inflates the USDT reserve, and deposits the 4% `ldx` fee (~8,910 USDT) into the token contract's own balance.
2. **Call `swapAndLiquifyStepv1()`** — the contract pushes its accumulated ~8,910 USDT into the pool; LP tokens are minted to the token owner, but the reserve is now far more USDT-heavy than fair.
3. **Sell** the token back into the artificially-deepened USDT reserve for more USDT than was spent.

PoC: **+5,615.25 USDT on MBC and +315.43 USDT on ZZSH = 5,930.68 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-MBC_ZZSH_exp` forks BSC at block **23,474,460**:

- PoC: DODO DVM flash loan 794,994 USDT → buy → `swapAndLiquifyStepv1()` stuffs the pair with the contract's own ~8,910 USDT fees → sell → **5,930.68 USDT** profit across MBC and ZZSH (tx `0xdc53a6b5…5c86`).
- Registry notes: tokens `^0.8.6` (PoC harness 0.8.34); bug class "missing access control on a state-mutating function (`swapAndLiquifyStepv1`) → AMM reserve manipulation".
