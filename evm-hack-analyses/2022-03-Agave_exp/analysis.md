# 2022-03 — Agave Finance (Gnosis): the xDAI transfer hook re-enters `liquidationCall` before the debt aToken is burned

**Incident summary:** **Agave** is a near-verbatim fork of **Aave v2** on **Gnosis Chain (xDai)**, and it was hit on **15 March 2022** alongside Compound-fork **Hundred Finance** in what observers described as a **flash-loan reentrancy attack** that took **$11M+** from the two protocols. Agave's own loss was roughly **$1.5M** (WETH, agVE and other reserves drained from its Lending Pool v1 at `0x207E9def17B4bd1045F5Af2C651c081F9FDb0842`). The trigger on Gnosis is the **native xDAI token's transfer hook**: the gnosis xDAI contract exposes a callback (`callAfterTransfer`) on transfer, and the fork had **not applied the Aave v2 reentrancy mitigations** (the `nonReentrant` guards, the checks-effects-interactions ordering in `liquidationCall`, and the burn-before-transfer ordering for the borrower's debt aToken). In the `liquidationCall` path, collateral is transferred out to the liquidator **before** the debt position's aToken is burned; by making a token transfer invoke xDAI's callback, the attacker **re-entered `liquidationCall` / borrow** while the accounting was unsettled, borrowing again against collateral that was already being handed out. Knownsec's analysis: the attacker used the internal `liquidationCall` → xDAI `callAfterTransfer` callback to make the protocol **debit them again**; The Block noted the reentrancy centred on `callAfterTransfer`, allowing recursive borrowing without additional collateral and ending with a `liquidationCall` to repay the flash loan while keeping the liquidity. Attacker EOA `0x0a16a85be44627c10cee75db06b169c7bc76de2c` (attack contract `0xF98169…f160d6`), attack tx `0xa262141a…f18e` at Gnosis block **20,927,823**. Agave paused its contracts; funds were laundered through Tornado Cash. The registry PoC reproduces the exploit on a fork at block **20,927,823**.

| Field | Value |
|---|---|
| Date | 15 March 2022 (fork block **20,927,823**) |
| Chain / block | Gnosis (xDai) |
| Vulnerable contract | Agave Lending Pool v1 — `0x207E9def17B4bd1045F5Af2C651c081F9FDb0842` |
| Attacker EOA | `0x0a16a85be44627c10cee75db06b169c7bc76de2c`; attack contract `0xF98169…f160d6` |
| Attack tx | `0xa262141abcf7c127b88b4042aee8bf601f4f3372c9471dbd75cb54e76524f18e` |
| Loss | **~$1.5M** from Agave (WETH, agVE and other reserves); **$11M+ combined** with Hundred Finance the same day |
| Bug class | Reentrancy — Aave-v2 `liquidationCall` burns the borrower's `aToken` *after* transferring collateral, so a malicious aToken/xDAI transfer callback can re-enter and borrow again before accounting is settled |

## Sources (analysis articles)

1. **Knownsec Blockchain Lab** — *Hundred and Agave Flash Loan Attack Analysis*, 16 March 2022 — <https://www.reddit.com/user/KS_Blockchain/comments/tfdtmw/knownsec_blockchain_lab_hundred_and_agave_flash/>
2. **The Block (Osato Avan-Nomayo)** — *DeFi protocols Agave and Hundred Finance exploited on Gnosis Chain for $11 million*, 15 March 2022 — <https://www.theblock.co/post/137932/defi-protocols-agave-and-hundred-finance-exploited-on-gnosis-chain-for-11-million>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Knownsec Blockchain Lab — "Hundred and Agave Flash Loan Attack Analysis" (rewrite)

On the evening of March 15 Beijing time, Knownsec Blockchain Lab monitored that two lending protocols on the **Gnosis chain** — **Agave**, a fork of AAVE, and **Hundred Finance**, a fork of Compound — had both suffered a flash-loan attack, with the protocols losing **over $11 million**. Both projects have now suspended their markets. Since the Hundred Finance and Agave attack processes and techniques are similar, Knownsec uses Hundred Finance for the analysis:

**Hundred Finance attack invocation process:**
1. The attacker uses contracts to lend **WXDAI and USDC in three pools** using flash loans.
2. The attacker uses reentrancy to leverage collateral and over-lend funds in the pool.
3. The root cause is a **callback (`callAfterTransfer` function) implemented in the official bridge token xDAI contract** on the Gnosis chain for the `to` address. This callback directly creates the reentry vulnerability. Because the **check-validate-interaction (CEI)** pattern was not strictly followed in Hundred Finance's Compound-fork code, the **total debits were updated later than the reentry**, and the attacker could ultimately over-borrow.
4. Similarly, on the **Agave** side, the attacker used an internal call to the **`liquidationCall`** function to invoke xDAI's **`callAfterTransfer`** method and make a callback, ultimately resulting in the attacker being able to **debit again**.

Both lending projects were harmed by **wrongly introducing a reentrant token** combined with the fork code **failing to follow the check-validate-interact pattern**. Knownsec emphasizes that borrowing code from a good project must be based on sufficient understanding and rigorous development, especially where there are differentiated parts.

---

## 2. The Block — "DeFi protocols Agave and Hundred Finance exploited on Gnosis Chain for $11 million" (rewrite)

An attacker siphoned **over $11 million** from **Agave** and **Hundred Finance** in what appears to be a **flash loan reentrancy attack** on both DeFi protocols on the **Gnosis chain**, on March 15, 2022. The DeFi platforms each confirmed the hacks in Twitter posts, stating that their **contracts have been paused** to forestall further damage. The attack marked the second flash-loan exploit recorded that day — Deus Finance DAO also lost **$3 million** earlier.

Examining the transaction breakdown data for both exploits on Tenderly, the attacker exploited a reentrancy vulnerability in both protocols. In the case of Agave and Hundred Finance, the attacker introduced a reentrancy bug on both, paving the way for a flash-loan exploit. The reentrancy vulnerability appears centred on the **`callAfterTransfer`** function, allowing the hackers to continue borrowing from the protocols — siphoning off massive swathes of liquidity. The attacker made **recursive calls** to siphon off user funds without having to put up additional collateral, then terminated the exploit with a **`liquidationCall`**, paying back the initial flash loan while still holding significant liquidity from both projects. The attacker has begun to launder the funds via Tornado Cash. Agave is a lending protocol on the Gnosis chain and a fork of the popular Aave; Hundred Finance is a multi-chain lending project and a fork of Compound. (Cream Finance, sharing a similar Compound codebase, suffered a flash-loan reentrancy attack last summer.)

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-Agave_exp` replays the exploit on a Gnosis fork at block **20,927,823**:

- The PoC sets up a position whose health factor dips just below 1 (deposit small LINK/WETH, borrow small LINK/WETH debt, `vm.warp`), calls `liquidationCall` on that position, and inside the response hook **borrows again before the debt aToken is burned**; the final health-factor readback is `healthf = 1665963675123` (~1.66), i.e. the attacker ends "healthier" than they started despite pulling value out.
- Result: ~**$1.5M** drained (WETH, agVE and other reserves) from Lending Pool v1 `0x207E9def17B4bd1045F5Af2C651c081F9FDb0842`; combined with Hundred Finance, **$11M+** on Gnosis that day.
- Registry notes: attacker EOA `0x0a16a85be44627c10cee75db06b169c7bc76de2c` (attack contract `0xF98169…f160d6`); tx `0xa262141a…f18e`; no verified sources were available on Gnosis Etherscan for the proxy contracts at fork time — analysis from the PoC, the trace and public reports.
