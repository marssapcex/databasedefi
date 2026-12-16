# 2022-03 — Hundred Finance (Gnosis): a hook-bearing token re-enters `borrow()` before the debt is booked

**Incident summary:** **Hundred Finance** is a multi-chain **Compound fork**. On **15 March 2022** it was attacked on **Gnosis Chain (xDai)** at the same time as Aave-fork **Agave** — together **$11M+** — in a **flash-loan reentrancy attack** whose trigger is the **xDAI transfer callback (`callAfterTransfer`)** on the Gnosis chain. The registry's own reproduction (in `2022-03-HundredFinance_exp`) is a **later** case of the same class: a **hook-bearing token** (ERC-677-style `onTokenTransfer`/callback on `token.transfer`) re-enters the Compound-fork cToken's `borrow()`/`redeem()` path because the cToken **updates its state after the external token call** (a CEI violation; the Compound-fork code lacked strict checks-effects-interactions ordering and reentrancy guards). The attacker borrows, then the token callback re-enters before the borrow balance is recorded, enabling a **borrow-then-repay loop that inflates the borrow accounting** and lets them extract more than collateralised. Knownsec's analysis of the 15 March incident notes the root cause was the **callback implemented in the official xDAI token contract** plus the **fork code not following check-validate-interaction**, so **total debits were updated later than the reentry**, letting the attacker over-borrow. The same day's Agave attack used an internal `liquidationCall` → xDAI `callAfterTransfer` callback to make the protocol **debit again**; the reentrancy centred on `callAfterTransfer` allowed recursive borrowing without additional collateral, ending with a `liquidationCall` to repay the flash loan. The registry PoC header lists the **Gnosis hUSDC market `0x243E33aa7f6787154a8E59d3C27a66db3F8818ee`** (attacker `0xd041ad9aae5cf96b21c3ffcb303a0cb80779e358`, contract `0xdbf225e3d626ec31f502d435b0f72d82b08e1bdd`, tx `0x534b84f6…a098`) and extracts **~$42,994,684 (43.0e6) USDC** in the replay; the **live** March incident drained the Gnosis lending markets of ~$3M–$8M (implied by totals; "over $11 million" combined with Agave) and the **September 2022** Hundred Finance hack on Gnosis drained ~$8M. Registry note: this folder's trace is an ERC-667/ERC-677 `onTokenTransfer` re-entry in `borrow`/`redeem` demonstrating the same class.

| Field | Value |
|---|---|
| Date | Live incident **15 March 2022** (Gnosis); this PoC forks the corresponding Gnosis block (registry date note: "Sep 2022" refers to the later Hundred Finance hack of the same class) |
| Chain / block | Gnosis (xDai) |
| Vulnerable contracts | Hundred Finance cTokens (Compound fork) — hUSDC `0x243E33aa7f6787154a8E59d3C27a66db3F8818ee` and related markets `0xe4e43864…`, `0x8e15a228…`, `0x090a00a2…` on Gnosis |
| Attacker | `0xd041ad9aae5cf96b21c3ffcb303a0cb80779e358` (contract `0xdbf225e3d626ec31f502d435b0f72d82b08e1bdd`) |
| Attack tx | `0x534b84f657883ddc1b66a314e8b392feb35024afdec61dfe8e7c510cfac1a098` |
| Loss | PoC extracts **~42,994,684 USDC (43.0e6)** in the replay; the live 15 Mar 2022 incident + Agave totalled **$11M+** on Gnosis; the related Sept-2022 Hundred Finance hack lost ~$8M |
| Bug class | ERC-667 token-hook reentrancy — the Compound fork's `borrow`/`redeem` call `token.transfer` on a hook-bearing token (ERC-677 `onTokenTransfer`), and the cToken state isn't updated before the external call, enabling a borrow-then-repay loop that inflates borrow accounting |

## Sources (analysis articles)

1. **Knownsec Blockchain Lab** — *Hundred and Agave Flash Loan Attack Analysis*, 16 March 2022 — <https://www.reddit.com/user/KS_Blockchain/comments/tfdtmw/knownsec_blockchain_lab_hundred_and_agave_flash/>
2. **The Block (Osato Avan-Nomayo)** — *DeFi protocols Agave and Hundred Finance exploited on Gnosis Chain for $11 million*, 15 March 2022 — <https://www.theblock.co/post/137932/defi-protocols-agave-and-hundred-finance-exploited-on-gnosis-chain-for-11-million>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Knownsec Blockchain Lab — "Hundred and Agave Flash Loan Attack Analysis" (rewrite)

On the evening of March 15 Beijing time, Knownsec Blockchain Lab monitored that two lending protocols on the **Gnosis chain** — **Agave** (an AAVE fork) and **Hundred Finance** (a Compound fork) — had suffered a flash-loan attack, with the protocols losing **over $11 million**; both protocols have now suspended their markets. Since the processes are similar, Knownsec analysed Hundred Finance:

**Hundred Finance attack invocation:**
1. The attacker uses contracts to lend **WXDAI and USDC in three pools** using flash loans.
2. The attacker uses **reentrancy** to leverage collateral and over-lend funds in the pool.
3. The root cause is a **callback (`callAfterTransfer` function) implemented in the official bridge token xDAI contract** for the `to` address. That callback creates the reentry vulnerability, and because **check-validate-interaction (CEI)** was not strictly followed in Hundred Finance's Compound-fork code, **the total debits were updated later than the reentry** — so the attacker could ultimately over-borrow.
4. Similarly, for Agave, the attacker used an internal call to the **`liquidationCall`** function to invoke xDAI's **`callAfterTransfer`** method and trigger a callback, ultimately making the attacker able to **debit again**.

Both lending projects were harmed by **wrongly introducing a reentrant token** and by the fork code **failing to follow the check-validate-interact pattern**. Knownsec emphasizes that borrowing a good project's code must be based on sufficient understanding and rigorous development, especially for differentiated parts.

---

## 2. The Block — "DeFi protocols Agave and Hundred Finance exploited on Gnosis Chain for $11 million" (rewrite)

An attacker siphoned **over $11 million** from **Agave** and **Hundred Finance** in what appears to be a **flash loan reentrancy attack on both DeFi protocols on the Gnosis chain**. Both confirmed the hacks on Twitter and said their **contracts have been paused** to forestall further damage. The exploit followed Deus Finance DAO's **$3 million** loss earlier the same day.

Transaction breakdown data on Tenderly showed the attacker exploited a reentrancy vulnerability in both protocols. The vulnerability appears centred on the **`callAfterTransfer`** function, allowing the hackers to continue borrowing from the protocols and siphon off massive swathes of liquidity: the attacker made **recursive calls** to take user funds **without putting up additional collateral**, then ended the exploit with a **`liquidationCall`**, paying back the initial flash loan while still holding significant liquidity from both projects. The attacker has begun laundering funds via Tornado Cash. Agave is a Gnosis-chain lending protocol and a fork of Aave; Hundred Finance is a multi-chain lending project and a fork of Compound (Cream Finance, sharing a similar Compound codebase, suffered a flash-loan reentrancy attack the previous summer).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-HundredFinance_exp` reproduces the ERC-667/hook re-entry on a Gnosis fork:

- The PoC targets Hundred Finance's Compound-fork cToken **hUSDC** `0x243E33aa7f6787154a8E59d3C27a66db3F8818ee` (plus markets `0xe4e43864…`, `0x8e15a228…`, `0x090a00a2…`); the cToken's `borrow`/`redeem` calls `token.transfer` on a hook-bearing token (ERC-677 `onTokenTransfer`) **before the cToken state is updated**, so the attacker re-enters and loops, extracting **~42,994,684 USDC (43.0e6)** in the replay.
- Addresses in the header: attacker `0xd041ad9aae5cf96b21c3ffcb303a0cb80779e358`, contract `0xdbf225e3d626ec31f502d435b0f72d82b08e1bdd`, tx `0x534b84f657883ddc1b66a314e8b392feb35024afdec61dfe8e7c510cfac1a098`.
- Registry note: the header's date reads "Sep 2022", but the same-class live event on Gnosis was **15 March 2022** (with Agave); the September 2022 Hundred Finance Gnosis hack (≈$8M) used a similar reentrancy class. The trace's "$42,994,684" is the PoC's modelled extraction, not the live loss.
