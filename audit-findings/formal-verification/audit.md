Formal verification — the bugs the Certora Prover found before anyone could exploit them, and the four ways a proof can still lie

name  : formal verification, as practised by Certora, across SushiSwap Trident, Aave V3, MakerDAO, Compound V3, Notional, Uniswap v4, Aave-on-zkSync, the Solidity and Vyper compilers — folder formal-verification
date  : 2021-11 → 2026-12. Trident verification concluded 2021-11-04; Aave V3 review 2021-11-12 → 2022-01-24; Notional reported 2022-01-07; MakerDAO FEoD counterexample May 2022, write-up 2022-06-16; Compound V3 Comet 2022-06; Uniswap v4 audit from 2024-07; Aave V3 on zkSync activation caught 2024-08-21; Solidity disclosures 2021-04 → 2022-06
impact: **nothing in this folder lost money** — with one exception, and the exception is the interesting one. Every bug below was found before deployment and fixed before deployment, except Notional, where the *specification* was wrong, the proof passed, the bug shipped, and a whitehat reported it on 2022-01-07 — hours of margin, a $1,000,000 + 100,000 NOTE bounty, and no funds lost. That is the whole thesis of this folder: the prover is only as good as the sentence you ask it to prove
type  : invariant break / two representations of the same fact drifting apart / an accounting value computed from the wrong variable / a bitmask one width too narrow / a compiler miscompile of a cleared bit. Plus the meta-class: a *vacuously true* specification
src   : Certora's own reports and post-mortems (Aave V3 `hackmd.io/@certora/BkQ0t785K`, Compound V3 report PDF, Trident `hackmd.io/@certora/rkQoqLseK`, MakerDAO `hackmd.io/@SaferMaker/DAICertoraSurprise`), the public CVL specifications (Certora/Examples `DEFI/ConstantProductPool/certora/spec/ConstantProductPool.spec`, aave-v3-core `Certora/certora`), the Solidity security-alert list, and the fixed/vulnerable sources quoted in src.md. Every claim below is traceable to one of those; where a source does not exist, this folder says so instead of inventing one

## What this folder is, and what it is not

This is the only folder in `audit-findings/` that is not one incident. It is a record of a *method*: the
Certora Prover, a formal-verification tool that takes EVM **bytecode** plus a specification written in CVL
(Certora Verification Language) and asks an SMT solver whether any execution exists that breaks the spec.
It is here because the user's brief asked for the cases, the bug codes, the attacker path if the bug had
shipped, and the mechanism by which the tool caught each one — and because a corpus of 982 exploited
incidents is exactly the place where it is worth recording the bugs that never became incidents.

It is not a claim that formal verification would have stopped the other 982. Most of those are economic
design failures, oracle failures, key compromises, bridge verification failures and plain access-control
bugs; several would have been caught by any invariant, several would not have been caught by any spec
anyone would think to write. The honest position is at the end of this file, in "four ways a proof can lie".

## Corrections to the brief, before anything else

Five things in the request that the primary sources do not support, stated plainly so the rest can be read:

1. **Aave V3 is not "two bugs".** The report lists **one Critical, two High, two Medium and one
   Recommendation**. The "extra High" the brief mentions — asset price feed vs EMode price feed confusion
   during liquidation — *is* the second High; it is not a third bug the list was missing.
2. **Aave V3 was reviewed 2021-11-12 → 2022-01-24, and Aave V3 went live in March 2022.** The brief's
   dates are right; the framing "trước khi V3 chạy thật" is exactly correct and worth keeping, because it
   is the point: the Critical was found *after* the external audits and *before* the deployment.
3. **MakerDAO: the trigger is not simply "governance calls `init()` on an ilk that already has `Art > 0`".**
   It is that `fold()` can drive an ilk's `rate` back to **0** while its `Art` is non-zero — and *then*
   `init()` passes its `require(rate == 0)` and snaps `rate` to `1e27`, at which instant `Σ Art·rate` jumps
   while `Vat.debt` does not. `fold()` itself respects the invariant; it is the second `init()` that breaks
   it. Kurt Barry states this explicitly, and the catch is credited to him (MakerDAO Protocol Engineering)
   with Uri Kirstein (Certora) as co-author, not to Certora alone.
4. **Notional was not a "double reward" bug.** It was double-counted **collateral**: the same currency was
   counted once as a bitmap currency and again as an active currency, so free collateral read ~2×, so the
   account could borrow against collateral it did not have. The invariant that was supposed to catch it was
   *vacuous* — true no matter what the code did — so the Prover reported "verified" and the bug went out.
5. **"Certora ngăn 28 bug critical" needs a footnote.** The number is real but it is Aave-specific and it
   says **"significant"**: Aave's December 2023 ARFC ("reviewed 169 smart contracts, 51,289 lines, 800+
   rules, prevented 28 significant bugs"). A March 2026 press release restates the same 28 as "28 critical
   vulnerabilities". Those are not the same claim, and the escalation happened in marketing, not in the
   report.

Two more small ones, because the brief asked for them by name: the **Vyper** item is Certora *reproducing a
bug that was already fixed* (Venom optimizer, fixed in Vyper 0.4.2, and the deployed code never used the
setting), not a live Vyper vulnerability; and the **Curve/Vyper reentrancy-lock bug of July 2023 was not
found by Certora** — it is a compiler bug, but a different one, found by the attacker. Do not merge them.

## How the tool works — the six mechanics behind every case below

Formal verification is not "more testing". It is a different question: *does there exist any input, in any
order, from any state, that makes the assertion false?* The mechanics matter because each case in this
folder is caught by a different one of them.

**1. It verifies bytecode, not source.** The Prover consumes the compiled EVM bytecode the chain will run.
This is why it can, and did, catch a *compiler* bug (Aave on zkSync, §2.8) and why a spec proven against
source can never be silently invalidated by an optimizer.

**2. Invariants are inductive, and quantified over all functions.** In CVL:

    invariant integrityOfTotalSupply()
        (totalSupply() == 0 <=> currentContract.reserve0 == 0) &&
        (totalSupply() == 0 <=> currentContract.reserve1 == 0)
        {
            preserved with (env e){
                requireInvariant balanceGreaterThanReserve();
                setup(e);
            }
        }

That single declaration is checked against the constructor (base case) and against **every** public and
external function, including ones the auditor never thought about (inductive step). `burnSingle` was
such a function.

**3. Rules can be parametric over methods and calldata.** `rule noDecreaseByOther(method f, address
account)` quantifies over *all* functions `f` and *all* callers, which is how Aave's "any operation should
preserve the user's health factor > 1" catches a repay path rather than a borrow path.

**4. Ghosts and hooks let you state properties about history.** The MakerDAO spec cannot read `Σ Art·rate`
off the contract, so the spec maintains a ghost variable updated in a hook on every write to `Art` or
`rate`, and the invariant compares that ghost with `debt()`. Without ghosts, half the properties in this
folder are unstateable.

**5. Summaries with axioms make non-linear code tractable — and this is where Compound's bug fell out.**
Bitwise and fixed-point code times out SMT solvers, so the spec replaces `isInAsset` / `updateAssetsIn`
with uninterpreted functions carrying axioms, and *first* proves the real implementation satisfies those
axioms. You are then verifying the rest of the system against a simplified but proven-correct stand-in.
When the real `isInAsset` failed its own axiom check (`uint8(1) << 8 == 0`), the counterexample was
already in hand.

**6. Three possible answers, and the third one is not a pass.** *Violation* — here is a concrete state and
call sequence (the counterexample, usually printed with real numbers). *Proof* — no such execution exists,
for all inputs. *Timeout* — no answer, which is not a proof and must be reported as such. Every Certora
report in this folder lists its timeouts and its assumptions; the Trident report, for instance, is explicit
that `burnSingle` and `flashSwap` **timed out** on the invariant and were verified under extra assumptions
(`kLast = 0`, i.e. the bar fee ignored). The bug was found anyway — via the same invariant at an earlier
version of the code — which is a good illustration that a timeout is a hole in the proof, not a bug.

## The record — every finding this folder covers

Severity is Certora's own, as printed in the report. "Rule" is the CVL identifier that produced the
counterexample; that is the "mã lỗi" in the strict sense — in a proof, the failing rule *is* the bug report.

| Protocol / target | When | Bug | Sev. | Rule that found it | Outcome |
|---|---|---|---|---|---|
| SushiSwap Trident `ConstantProductPool` | 2021-11 | `burnSingle` computes payout from **balances** but subtracts from **reserves**; one call can zero a reserve, then a 1-wei swap takes the other | **Critical** | `integrityOfTotalSupply` | fixed before deploy — payout computed from reserves |
| SushiSwap Trident | 2021-11 | `burnSingle` always swapped token0→token1 regardless of `tokenOut` | High | `burnTokenAdditivity` | fixed before deploy |
| SushiSwap Trident | 2021-11 | `burnSingle` could only burn with token1 out (faulty `require`) | High | `pathSanityForToken0` | fixed before deploy |
| SushiSwap Trident | 2021-11 | reserves non-zero with `totalSupply == 0` bricks minting; `_update` divided by zero | Medium | `integrityOfTotalSupply` (earlier code) | operations gated on non-empty pool |
| SushiSwap Trident | 2021-11 | BentoBox **shares** confused with token **amounts** | Medium | `afterOpBalanceEqualsReserve` | fixed before deploy |
| Aave V3 `repayWithATokens` | 2022-01 | repay on behalf of another user with aTokens skips the health-factor check → withdraw your own collateral for free, debt stays | **Critical** | "Any operation should preserve user's HF > 1" | feature cancelled for third-party repayment |
| Aave V3 isolation mode | 2022-01 | a user can hold an isolated **and** a non-isolated asset as collateral via `AToken.transfer`, liquidation, `mintUnbacked` → debt ceiling bypassed | High | "A user can't hold both an isolated and non-isolated asset" | isolation check added to those paths |
| Aave V3 liquidation | 2022-01 | asset price feed vs **EMode** price feed confusion when liquidating | High | "Emode source price usage" | price source chosen by EMode |
| Aave V3 liquidation | 2022-01 | EMode liquidation uses the wrong liquidation bonus | Medium | — | bonus selected by EMode |
| Aave V3 repay | 2022-01 | repaying with aTokens updates the interest rate as if underlying had been supplied | Medium | — | rate update corrected |
| MakerDAO `Vat` | 2022-05 | FEoD false if `init(ilk)` runs with `Art > 0` and `rate == 0` (reachable because `fold` can return `rate` to 0) | — | `fundamental_equation_of_dai` | no patch needed for funds; the *invariant statement* was amended |
| Compound V3 Comet | 2022-06 | `isInAsset` masks with `uint8(1) << offset` → false for asset offsets 8-14 → collateral ignored in `isBorrowCollateralized` / `isLiquidatable` / `absorb` | High (report) | `integrityOfAssetsInFlags`, via `check_update_UserCollateral` | fixed in commit `4cbb7e6a`, proven after |
| Notional V2 | 2022-01 | invariant written was **vacuous**, so the double-count of a currency as bitmap + active passed verification; whitehat found it | Critical (shipped) | `bitmapCurrencyIsNotDuplicatedInActiveCurrencies` — *wrong premise* | $1M + 100k NOTE; `enableBitmapCurrency` frozen, then no longer changeable |
| Uniswap v4 `PoolManager` | 2024 | `tickAtSqrtRatio(pool.sqrtPrice) == pool.tick` violated when a swap crosses a tick — tick advances, sqrtPrice not corrected | Medium | same invariant, verbatim | fixed and re-proven |
| Aave V3 on zkSync Era | 2024-08 | LLVM folds `(xor (shl 1, x), -1)` to `rotl ~1, x` with `~1` zero-extended from 64 bits → clearing one borrow flag clears **every lower flag** | Critical (potential) | no rule — bytecode disassembly + a deliberately convoluted re-implementation | zksolc 1.5.3 / zkvyper 1.5.4; pool paused, then activated |
| Solidity compiler | 2021-2022 | three codegen/optimizer bugs reported by Certora's John Toman: ABI-decoder memory isolation (≤0.8.3), data-location change on internal override (0.6.9-0.8.13), inline-assembly memory writes deleted (0.8.13-0.8.14) | medium / very low / medium | Prover run **on compiler output** | fixed 0.8.4, 0.8.14, 0.8.15 |
| Vyper compiler (Venom) | 2026 | optimizer conflated two locals into one stack slot (`y` and `y_prev`), loop always returned after one iteration | — | Concord (Certora's compiler-side tool) | already fixed in 0.4.2; deployed code unaffected |

Scale, for calibration, from Aave's own governance record: **169 contracts, 51,289 lines of Solidity,
800+ CVL rules, 28 significant bugs prevented** across the 2022-2023 engagement, plus ten bugs in Aave V2
(20 contracts, 5,500 lines) and five in V3. Certora's own running claim is "more than 100 bugs in DeFi
smart contracts"; the per-engagement numbers are the ones worth trusting.

## §2 — the cases, one by one

Each case has four parts: the bug, the code (verbatim in src.md), the attacker path **if it had shipped**
(full step-by-step in poc.md), and the mechanism by which the Prover got there. The mechanism is the part
worth learning.

### 2.1 SushiSwap Trident — one operation, two sources of truth (Critical, 2021-11)

Trident's `ConstantProductPool` keeps `reserve0`/`reserve1` updated by `_update()`, but reads live
`balance0`/`balance1` from the BentoBox. **The two can differ**: anyone can transfer tokens into the pool
without going through it, so `balance ≥ reserve` is an invariant (`balanceGreaterThanReserve`), not an
equality. `burn()` uses reserves; `swap()` uses balances; `burnSingle()` — which burns LP, then swaps one
side for the other — used **balances to compute the amounts and reserves to subtract them**:

    uint256 amount0 = (liquidity * balance0) / _totalSupply;   // buggy: balance, not reserve
    ...
    amount1 += _getAmountOut(amount0, 0, _reserve1 - amount1); // subtracts from reserve

Set the donation so that `liquidity * balance0 / totalSupply == reserve0` and the swap's input reserve is
`reserve0 - reserve0 = 0`, and `_getAmountOut` returns **the whole output reserve**. One call empties
token1's reserve while `totalSupply > 0`. `swap()` then only refuses when `reserve0 == 0`; here reserve1 is
zero, so a 1-wei swap of token1 in (amount in = balance1 - reserve1, which the donation makes non-zero)
takes the entire reserve0. The pool is empty and the LP tokens are still valuable on paper.

**How the Prover found it.** One invariant, written before the attack was imagined: for a pool with LP
supply, neither reserve may be zero — `totalSupply() == 0 <=> reserve0 == 0` and the same for reserve1.
The invariant is checked against `swap` (holds) and `burn` (holds) and `burnSingle` (**violated**), and the
Prover hands back a concrete assignment: `balance0 = 10,000`, `liquidity = 100`, `totalSupply = 1,000`,
`reserve0 = 1,000`. That is the whole attack skeleton, handed over as numbers. The published spec file in
`Certora/Examples` still carries the comment: *"This invariant catches the original bug in Trident where
the amount to receive is computed as a function of the balances and not the reserves."*

**Honest footnote.** Sushi's own account is that Cristoph Michel found the same bug independently. Formal
verification did not have unique insight here; it had a spec that made the property explicit and a prover
that quantified over the operation nobody had unit-tested in combination.

### 2.2 Aave V3 — `repayWithATokens` (Critical, 2022-01) and why the fix removed a feature

`executeRepay` lets `msg.sender` burn **their own aTokens** to clear **someone else's** debt
(`onBehalfOf`). `validateRepay` checks amount, active, paused and debt-index freshness — nothing about the
caller's health factor, because a repay is normally good for the protocol. It is not good when the collateral
you are eating belongs to *you* and the debt you are clearing belongs to *a second account you control*:

1. Account A: supply ETH, borrow DAI. Account B: supply DAI, borrow USDC (B has no other collateral).
2. B calls `repayWithATokens(onBehalfOf = A, asset = DAI)`. B's aDAI is burned; A's DAI debt goes to zero.
3. A withdraws the ETH. B's position is now 0 collateral, USDC debt — bad debt the protocol absorbs.

The failure mode is not "steal a balance", it is *choose to go underwater in one account in exchange for
freeing another account's collateral* — a way to convert "I am liquidatable" into "I have the money". The
Prover's property was the general one: **any operation preserves a user's HF > 1**; a repay that lowers the
caller's health factor below 1 while leaving a healthy position behind violates it.

The fix (Aave issue #265, branch `fix/256-repayWithATokens-lack-validation`) **cancels repayment with
aTokens on behalf of another user**. The lesson is unusual and worth stating: the correct remediation of a
missing check was to remove a feature, because there was no version of "burn my aToken to pay your debt"
that could be made safe.

### 2.3 Aave V3 — isolation mode, and the invariant nobody writes by accident

Isolation mode exists so a new, thin asset can be listed with a **debt ceiling**: you may borrow only
stablecoins against it, and only up to a cap. The report's High is that a user could end up holding an
isolated asset *and* a non-isolated asset as collateral, at which point the ceiling that should bind the
position is computed over a collateral set the risk parameters never anticipated. Three entry points, not
one: `AToken.transfer()` (which moves collateral between accounts without re-checking flags), the
liquidation path, and `mintUnbacked()`. The fix adds an isolation check to each.

The property, in CVL, is one line and reads like a comment in a risk document — *a user cannot hold both an
isolated and a non-isolated asset as collateral* — and it is exactly the kind of line a manual auditor
writes in a spreadsheet and never mechanically checks. Side benefit found by the same rule: a Recommendation
that another user's `supply()` / `AToken.transfer()` can **force** a victim into isolation mode and
temporarily block their borrowing (a griefing DoS, fixed by letting the user exit).

### 2.4 Aave V3 — the price-feed case that is easy to miss and expensive to get wrong

Two Highs, not one. The second: when liquidating an EMode position, the code could read the **asset's** price
feed where the **EMode category's** feed was intended (or vice versa). Two different prices for the same
collateral, one used to decide "is this account liquidatable", the other to decide "what is it worth". In a
liquidation that flips solvency; the corresponding Medium is the same confusion applied to the liquidation
*bonus* — a wrong bonus is a straight value transfer from the borrower to the liquidator. The rules are
named for the money: "Emode source price usage", "bonus rewarded correctly according to EMode".

### 2.5 MakerDAO — the most famous invariant in DeFi, false since 2018

The Fundamental Equation of DAI:

    Vat.debt = Vat.vice + Σ_i Vat.ilks[i].Art · Vat.ilks[i].rate

`Vat.init(ilk)` is:

    function init(bytes32 ilk) external auth {
        require(ilks[ilk].rate == 0, "Vat/ilk-already-init");
        ilks[ilk].rate = 10 ** 27;
    }

and `Vat.fold(...)` adds a signed rate delta — including a delta that brings `rate` to **0** — while
`Art` stays where it is. So this state is reachable: `rate == 0`, `Art > 0`, `debt` unchanged (because
`Art · 0 = 0`). `init` then passes its only check and sets `rate = 1e27`. The instant it does, the
right-hand side becomes positive while `debt` does not move. FEoD violated.

The Prover found it with a ghost: `sumOfVaultDebtGhost()` updated in a hook on every `Art`/`rate` write,
and the invariant `debt() == vice() + sumOfVaultDebtGhost()` checked against all functions. The failing
function was `init`; the pre/post state showed the ghost jumping from 0 to a non-zero value with `debt()`
still 0.

**Impact, stated honestly: no funds.** Triggering it requires governance to call `init` on an ilk that was
already poisoned, and the result is an accounting skew — `debt` understates the true `Σ Art·rate` — which
matters to the global debt ceiling (`Vat.Line`) and to the size calculation in Emergency Shutdown (`End`),
not to any user's balance. What made it famous is different: the equation had been treated as *mathematically
provable by hand* since 2018, survived every manual audit, and was false in one edge case. The manual proof
had silently assumed `rate == 0 ⇒ Art == 0`. That assumption was never written down, so nobody checked it.

### 2.6 Compound V3 (Comet) — a mask one byte too narrow

`UserBasic.assetsIn` is a `uint16` bit vector, two bits per asset, 15 assets. Comet used to support 8
assets; when it grew to 15, some code kept the old assumption:

    function isInAsset(uint16 assetsIn, uint8 assetOffset) internal pure returns (bool) {
        return (assetsIn & (uint8(1) << assetOffset) != 0);   // uint8! 1 << 8 == 0
    }

`uint8(1) << 8` is `0` in 8-bit arithmetic, so `isInAsset` returns **false for every asset with offset
8-14**. That single boolean feeds `isBorrowCollateralized`, `isLiquidatable`, `getLiquidationMargin`,
`getBorrowLiquidity` and `absorbInternal`. Consequences, all three from the report:

- collateral at offset ≥ 8 is invisible when checking borrow capacity → a correctly collateralised user is
  refused (or, worse, borrows against a smaller base than they have) — a self-inflicted DoS;
- collateral at offset ≥ 8 is invisible to `isLiquidatable` → a **fully collateralised account can be
  liquidated**, i.e. seized and bought at the storefront discount by anyone;
- `absorbInternal` zeroes collateral balances but the flag stays set, so state and flags disagree.

Nothing needed a bug in the attacker's favour beyond calling a permissionless function on someone else's
account: `absorb()` requires only that `isLiquidatable` returns true, and the mask is what makes it true.

**How it was caught** — the most instructive mechanism in the folder. The Prover cannot reason well about
bitwise operations, so the spec: (1) replaced `isInAsset` / `updateAssetsIn` with uninterpreted functions
over a plain mapping, (2) proved the *real* implementations satisfy the axioms that justify the
replacement (`rule check_update_UserCollateral`: balance 0→non-zero ⇒ flag true, non-zero→0 ⇒ flag false),
and (3) then checked the system-level invariant

    invariant integrityOfAssetsInFlags(address user, uint8 asset)
        userCollateral[user][asset].balance > 0 <=> isInAssetsIn(userBasic[user].assetsIn, getAssetOffset(asset))

Step (2) failed, at `assetOffset 8`, with a concrete counterexample: balance changed 0 → 1, flag stayed
false. The bug was in the *summarised* function, one layer below where the main invariant lives. Fixed in
commit `4cbb7e6a`; the Prover then proved the patched implementation. Two years later Trail of Bits
re-derived the same bug with an Echidna invariant in minutes (§3) — which is a compliment to the invariant,
not an insult to the prover.

### 2.7 Notional V2 — the day the proof was right and the sentence was wrong

Notional's two representations of a currency: `bitmapCurrencyId` (one currency, explicitly enabled) and
`activeCurrencies` (up to nine, assigned automatically). `enableBitmapForAccount` is supposed to remove the
newly-bitmap currency from `activeCurrencies`. It does — **only while no bitmap currency is set**. Change the
bitmap currency, and the old active entry is not cleared. The same currency is then both, so free-collateral
computation visits it twice, so the account's collateral reads double, so it can borrow against collateral it
does not have. The whitehat's PoC drained the whole 26.2M DAI market on a fork.

The team *had* verified this. The invariant they wrote:

    invariant bitmapCurrencyIsNotDuplicatedInActiveCurrencies(address account, uint144 i)
        0 <= i && i < 9 && getBitmapCurrency(account) != 0 &&
            (
                (hasCurrencyMask(account, i) && getActiveUnmasked(account, i) == 0) ||
                    getActiveMasked(account, i) == 0
            ) => getActiveUnmasked(account, i) != getBitmapCurrency(account)

Read the premise: it says "either this slot has a flag but a **zero** currency id, or the whole slot is zero".
Both disjuncts already imply the currency id is zero; the bitmap currency is required non-zero; therefore
the conclusion is true *before any code runs*. The Prover did its job perfectly and proved a tautology.

The corrected invariant is the sentence a human would have written, and it is shorter:

    invariant bitmapCurrencyIsNotDuplicatedInActiveCurrencies(address account, uint144 i)
        0 <= i && i < 9
            && getActiveUnmasked(account, i) != 0
            && hasCurrencyMask(account, i)
                => getActiveUnmasked(account, i) != getBitmapCurrency(account)

Run against `enableBitmapForAccount`, it produces the counterexample immediately: pre-state bitmap = 0,
slot 8 holds `0x3ffe` with the active flag set; post-state bitmap = `0x3ffe` and the active entry is still
there. The bug Certora's post-mortem was written to explain is not "the tool missed it" — it is "a vacuous
premise is indistinguishable from a safe system unless something checks for vacuity". Certora added vacuity
checks to every Prover run afterwards; that change is the actual product of this incident.

### 2.8 Aave V3 on zkSync Era — when the verifier's target is the compiler

`UserConfigurationMap` stores borrowing/collateral status as bit pairs in a `uint256`. Clearing the borrow
flag for reserve `i` is the idiom `self.data &= ~(1 << (2*i))`. LLVM has folded
`(xor (shl 1, x), -1)` into `(rotl ~1, x)` since **2015** — correct when `~1` is a 256-bit all-ones-except-
bit-0 constant. On the EraVM target the constant was materialised as an **unsigned 64-bit** value and
**zero-extended** to 256 bits instead of sign-extended. The rotation therefore brought zeros back in from
the left, and "clear bit 2i" became "clear bit 2i **and every lower bit**".

Observed on 2024-08-21 during the activation rehearsal: repaying the whole wstETH debt should leave
`…101111`; the state read `…100000`. A user appears to have no borrows and only wstETH collateral — from
which the next steps (withdraw collateral that is still owed, or borrow against phantom headroom) are the
drain. It never reached users: Aave Guardian paused all assets, Aave Labs / BGD Labs / Matter Labs / Certora
traced it, and the LLVM fix landed 2024-08-17 with zksolc 1.5.3 / zkvyper 1.5.4 on 2024-08-27. The
deployed contracts were byte-identical to other chains' — the *compiler* differed.

**How it was caught** is the part that belongs in this folder. Not by a rule. Certora disassembled the
zkEVM bytecode, found a `rol` with a 64-bit constant where the source had no rotation at all, and then
**proved** it was an optimizer artifact by rewriting the same logic in a deliberately convoluted way
(`bit - 1` masking instead of `~bit`) — the `rol` disappeared, behaviour was correct. That is the same
technique as verifying bytecode rather than source, applied in reverse: read the artifact, then perturb the
source to isolate the transformation.

### 2.9 The compilers themselves

Certora's Solidity disclosures are in the official `docs.soliditylang.org` bug list, all reported by John
Toman: memory isolation violation in the ABI decoder v2 (introduced 0.5.8, fixed **0.8.4**); data-location
change on internal override (0.6.9 → fixed **0.8.14**); inline-assembly memory writes deleted by the Yul
optimizer when the block touches no Solidity variables (0.8.13-0.8.14, fixed **0.8.15**, printed as
`InlineAssemblyMemorySideEffects`). The last one is the one to remember, because the trigger is a *shape*:

    contract Test {
        function test() external {
            assembly { mstore(0, 0x123456789abcdef) }
            assembly { log0(0, 64) }
        }
    }

compiled with `--optimize` and legacy codegen, drops the `mstore`. The Prover found it the least glamorous
way possible: it ran on compiler output, expected an `mstore`, and it was not there.

The Vyper/Venom item (2026) is Certora's newer tool, **Concord**, which decompiles the *optimized* output and
compares it to the unoptimized semantics. It reproduced a bug in which the Venom optimizer mapped two locals
(`y`, `y_prev`) to the same stack slot:

    B879 = R874 > R874          // y > y_prev, after optimization: the same register twice
    R893 = R874 - R874          // diff = y - y_prev, always 0

so a convergence loop returned after one iteration. Vyper had already fixed it (0.4.2), and the deployed
contract that triggered the analysis did not use the setting — which is exactly the caveat to state. The
Curve exploit of July 2023 (`@nonreentrant` slots not shared between functions, Vyper 0.2.15-0.3.0) is a
different compiler bug and was not found this way; it is listed here only so nobody conflates the two.

## §3 — four ways a proof can lie (and why this folder exists)

**1. The spec is vacuous.** Notional. A premise that implies the conclusion proves nothing; the Prover
happily reports "verified". Mitigation: vacuity checks on every run (now standard in Certora), and the
discipline of writing the *negation* first — "show me a state where a currency is both bitmap and active"
— then checking that the tool can actually reach it.

**2. The assumption is wrong.** Certora's own 2026 write-up records the case: a specification added a
requirement that restricted the range of a contract input, a whitehat later exploited an input outside that
range, a large bounty was paid, and re-running the Prover *without* the assumption flagged the same bug
immediately. Every `require` in a spec is a promise about the world, and promises about the world expire.
Mitigation: write every assumption down in the report, and enforce it in the live contract so real inputs
cannot leave the proven envelope.

**3. The code you verified is not the code that runs.** A compiler bug (Aave on zkSync) is the extreme case;
a stale commit, a different optimizer setting, or a deployment script that wires a different implementation is
the common one. Mitigation: verify bytecode, pin the commit hash in the report (Certora's Aave report pins
`a87d546`), and re-run on the deployed artifact.

**4. The property you proved is not the property you meant.** Trident's High "#2" is the clean example: the
spec said "burning gives you the right amounts", and the code gave you the right *total* through the wrong
token. A relational/parametric rule (`burnTokenAdditivity`, `pathSanityForToken0`) was needed to state the
thing the developers actually believed. This is not a tool failure; it is the reason the rule-writing is the
work.

And the counter-evidence, which a folder of successes owes the reader: **Trail of Bits' "Why fuzzing over
formal verification?" (2024-03) took the MakerDAO and Compound bugs and re-derived both with Echidna
invariants written in Solidity — minutes, on a laptop.** Their point is not that formal verification is
useless; it is that the *invariant* carried the insight, and a fuzzer can often discharge it. The prover's
unique contribution is the exhaustive answer and the minimal counterexample; the fuzzer's is that someone
actually writes the invariant at all. The practical recipe both camps now give is the same: fuzz the
invariants first, then prove the ones that matter, and treat timeouts as open holes rather than passes.

## Tóm lại

Certora mạnh nhất ở việc bắt:

- bug **logic kinh tế / accounting** sâu — hai cách biểu diễn của cùng một sự thật trôi khỏi nhau
  (`reserve` vs `balance`, `assetsIn` vs `userCollateral.balance`, `debt` vs `Σ Art·rate`,
  `bitmapCurrencyId` vs `activeCurrencies`, `tick` vs `sqrtPrice`);
- **invariant bị phá vỡ** — kể cả những invariant đã được coi là "chứng minh được bằng tay" từ 2018;
- **corner case cực hiếm** mà fuzzing/audit thường bỏ sót — `uint8(1) << 8 == 0`,
  `rate == 0` mà `Art > 0`, một lệnh `rol` với hằng số 64-bit.

Nhiều bug Critical của họ được tìm **sau khi đã audit thủ công**, trước khi code lên mainnet:
Trident (Critical, pool-draining) sống sót qua mọi vòng audit; `repayWithATokens` của Aave V3 sống sót
qua sáu hãng audit; Comet sống sót qua audit của chính Compound. Đó chính là giá trị của formal
verification kiểu Certora — không phải "không còn bug", mà là **một câu phát biểu đúng về hệ thống, được
kiểm tra trên mọi input và mọi thứ tự gọi**, cùng một counterexample cụ thể khi nó sai.

Và giới hạn, nói cho công bằng: công cụ chỉ mạnh bằng *câu spec* bạn viết. Notional là bằng chứng — spec
đúng cú pháp, prover chạy xong, in ra "verified", và bug vẫn ra mainnet vì premise đã bao hàm conclusion.
Vì vậy quy trình đúng là: viết invariant → cho fuzzer đập trước → chứng minh những cái quan trọng → kiểm
tra vacuity → ghi lại mọi assumption → verify đúng bytecode sẽ deploy.
