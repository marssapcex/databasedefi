# 2020-08 — Opyn ETH put: one `msg.value` reused across the vault loop in `exercise()`

**Incident summary:** Opyn's `oToken` is a collateralized options contract. For an ETH-underlying put, exercising means: the holder hands the contract the protected **underlying (ETH)** and in return receives **USDC collateral** out of a writer's vault. The public `exercise(oTokensToExercise, vaultsToExerciseFrom[])` loops over the supplied vault list and calls the internal `_exercise()` once per vault. The ETH payment is validated **inside** `_exercise()` with `require(msg.value == amtUnderlyingToPay)` — but `msg.value` is a transaction-wide value, so the same ETH satisfies that check once for **every** vault in the loop. Calling `exercise{value: 30 ETH}(600 oTokens, [vaultA, vaultB])` made the contract process `_exercise(300, vaultA)` and `_exercise(300, vaultB)`, each checking `msg.value == 30 ETH` and each paying out collateral — the attacker collected collateral from **two** vaults for one ETH payment, and then called `removeUnderlying()` to pull back the 30 ETH that had been credited to their own vault. In total **943,425.13 USDC** was at risk, **371,260 USDC** was lost to the attacker, and **572,165.13 USDC** was recovered by white-hack operations.

| Field | Value |
|---|---|
| Date | 4 August 2020 (attack transactions around 09:25 AM UTC; disclosed same day) |
| Chain / block | Ethereum mainnet; registry PoC forks at block **10,592,516** |
| Vulnerable contract | oToken (Opyn ETH put) — `0x951D51bAeFb72319d9FBE941E1615938d89ABfe2` |
| Attacker EOA / contract | `0xe7870231992Ab4b1A01814FA0A599115FE94203f` (also the attacker's own vault) |
| Second vault in the registry PoC | `0x01BDb7Ada61C82E951b9eD9F0d312DC9Af0ba0f2` |
| Second vault cited by SlowMist | `0x076c95c6cd2eb823acc6347fdf5b3dd9b83511e4` |
| Attack txs | `0x56de6c4bd906ee0c067a332e64966db8b1e866c7965c044163a503de6ee6552a` (registry reference); `0xa858463f30a08c6f3410ed456e59277fbe62ff14225754d2bb0b4f6a75fdc8ad` (SlowMist's example: 272 ETH in, 467 ETH out); `0xd06378b73536e7718895069a5219855774d362db47312dc304dfd4b6e39ef000` (PeckShield's Bloxy illustration: two vaults, 150 oETH, 75 ETH, two 24,750 USDC transfers) |
| Loss | At risk 943,425.13 USDC; lost 371,260 USDC; recovered via white-hacks 572,165.13 USDC |
| Bug class | Business logic — transaction-wide `msg.value` checked per loop iteration (double-spend of the ETH payment) |

## Sources (analysis articles)

1. **Opyn** — *Opyn ETH Put Exploit Post Mortem*, 11 August 2020 — <https://medium.com/opyn/opyn-eth-put-exploit-post-mortem-1a009e3347a8> (earlier incident note: <https://medium.com/opyn/opyn-eth-put-exploit-c5565c528ad2>)
2. **PeckShield** — *Opyn Hacks: Root Cause Analysis*, 5 August 2020 — <https://peckshield.medium.com/opyn-hacks-root-cause-analysis-c65f3fe249db>
3. **SlowMist** — *SlowMist: Detailed Analysis of Opyn Contract Being Hacked (Released in 2020)* — <https://slowmist.medium.com/slowmist-detailed-analysis-of-opyn-contract-being-hacked-5b0308b3ba6f>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Opyn — "Opyn ETH Put Exploit Post Mortem" (rewrite)

### Scope

- Only **ETH put** oToken contracts were affected; users of other options were not.
- At-risk totals: **943,425.13 USDC**; **371,260 USDC** lost in the hack; **572,165.13 USDC** safely recovered via white-hat hacks.

### What Opyn did about it

- For **put sellers**, Opyn reimbursed all affected ETH put sellers in full (all oETH put sellers were reimbursed by 9 August 2020).
- For **put buyers**, to provide liquidity Opyn offered to buy ETH put options at 20% above Deribit's best ask price for two weeks; and if any unsold oETH puts ended up in the money before expiry, users could exercise by messaging the team on Discord.
- For **all users**, the team asked users not to create new oETH put vaults or buy/sell oETH puts except through the process defined with the Opyn team.

Opyn's stated commitments: rehaul security practices, set up transaction monitoring, rigorous testing for every Solidity code release, add pause functionality for contracts released, increase the scope and size of the bug bounty, full audits for every piece of code released, and more emphasis on test-driven development.

### Timeline of events (all times PT)

- **9:59 PM (Aug 3)** — a user asks about a suspicious transaction in the general Discord channel.
- **3:05 AM** — a user posts that they have trouble withdrawing collateral.
- **4:00 AM** — Opyn starts looking into the transaction to determine if it is problematic.
- **5:20 AM** — team assembles after determining it is either a large bug or a hack.
- **5:40 AM** — Opyn contacts trusted security and incident-response advisors, including samczsun, Taylor Monahan, OpenZeppelin and Jared Flatow.
- **6:00 AM** — all liquidity is removed from oETH Puts (and preemptively from other options too) so users cannot interact with the affected contracts and the attacker cannot get the oETH liquidity needed for further attacks; the front end is updated to block interactions with oETH Puts.
- **6:30 AM** — the exploitable line of code is identified, stemming from [this line](https://github.com/opynfinance/OptionsProtocol/blob/master/contracts/OptionsContract.sol#L805). Opyn raises the exercise fee to the maximum of **10%** to reduce the profitability of an attack and allow recouping a percentage of funds if anyone exploited the vulnerability again.
- **7:00 AM** — The White Hack Group, Bokky Poobah and Harry Denley provide additional input, validating the analysis.
- **7:30 AM** — having identified that additional user funds were at risk, Opyn limits public discussion of the exploit (because other oToken holders who knew about the exploit and held oTokens could recreate it and steal the remaining funds) and begins a detailed analysis of how many funds remain at risk, from which users and vaults.
- **8:00 AM** — Opyn tallies and confirms **572,165.13 USDC** still at risk in the put contracts. It starts analysing an additional attack vector where an attacker **mints** oTokens instead of buying them, to understand profitability and determine a safe white-hat hack strategy.
- **9:00 AM** — a method is designed to safely remove a significant portion of the remaining USDC collateral from vaults. In the absence of a pause function, with help from samczsun and Jared, the team begins to white-hack the remaining funds. The fastest and safest way found: write a contract that can, atomically, increase the collateralization requirement, liquidate all users, and then lower the collateralization requirement.
- **9:30 AM** — users begin discussing the suspicious transactions as an exploit; Opyn drafts a statement balancing informing users with the risk that too much disclosure could put additional funds at risk.
- **10:00 AM** — Opyn releases a public statement informing users, but not revealing exploit details until all at-risk USDC collateral has been removed safely.
- **11:40 AM** — samczsun helps execute the first white hack successfully.
- **2:30 PM** — the first **439,170 USDC** has been rescued from the contracts. The team starts brainstorming ways to rescue the remaining funds, some of which are in the attacker's vaults.
- **3:30 PM** — Opyn publishes an update about the first white hack, an overview of the exploit, and initial actions for affected ETH put users.
- **4:00 PM** — a second white-hack method is found to save all remaining funds.
- **6:30 PM** — samczsun helps recover **132,995 USDC** through the second white hack.
- **10:45 PM** — community updated about reimbursement.
- **Aug 5, 9:55 PM** — update: ETH put buyers can choose to exercise their option with Opyn if it ends up in the money before expiry.
- **Aug 6, 10:59 AM** — update to ETH put sellers about the reimbursement process.
- **Aug 7, 10:50 AM** — list of affected ETH put seller addresses and balances posted for review.
- **Aug 9, 10:00 AM** — all ETH put sellers reimbursed in full.

### Background: `msg` in Solidity

The `msg` global object exposes information about the current contract call. To illustrate, the post gives a simple `Bank` contract with an external `depositCheque` function calling an internal `_depositCheque` helper — the internal helper reads the *same* `msg` data as the external call, each time it is invoked.

### Background: Opyn and options

Opyn options give the holder the right but not the obligation to sell or buy the underlying at a pre-specified strike price, at any time before expiry. In this case the options at risk were oETH put options: the right but not the obligation to sell ETH for a pre-specified amount of USDC before expiry.

### The exploit

Opyn's `exercise` has an external function that calls an internal function in a `for` loop. The issue arises on **line 809** of `OptionsContract.sol`, which checks that `msg.value` for the internal exercise function matches `underlyingToPay`. Since the internal function derives the `msg` data from the external function, calling the internal function multiple times passes the **same** `msg` data multiple times.

For ETH put options, the `exercise` function does not work for exercising from multiple vaults at the same time — other than through the exploit below. The problem arises when the attacker calls the external `oToken.exercise(oTokensToExercise, [vaultAttacker, vaultVictim])` on vaults in these states:

- **vaultAttacker**: `oTokensIssued = oTokensToExercise / 2`; `Collateral = X USDC`.
- **vaultVictim**: `oTokensIssued >= oTokensToExercise / 2`; `Collateral >= X USDC`.

The internal `_exercise(...)` requires `msg.value == oTokensToExercise` (the amount of ETH passed in equals the number of options exercised). Calling the external `exercise` with 2 vaults can trick `_exercise` into thinking 2 ETH is sent when only 1 ETH is sent. Thus the attacker, without paying the underlying for the exercise on the victim's vault, takes out X USDC as collateral.

The exploit requires oTokens: they can be bought on Uniswap or minted by the attacker. If bought on Uniswap, net profit = X USDC − cost of tokens (before exercise and gas fees). If minted, the attacker's worst case is breaking even and best case is X USDC (absent fees) depending on whether their vault is later attacked. The mint-based vector is unlikely to be profitable before expiry, but in the final block before expiry the attack could steal all the collateral in all vaults.

### The attack

The attacker can **pay the underlying one time and use it for multiple exercises** within the same `exercise` call, as long as the exercised amount on each vault is the same size.

Looking at one attack transaction (`0x56de6c4bd906ee0c067a332e64966db8b1e866c7965c044163a503de6ee6552a`), the attacker wrote a wrapper contract that conducts four actions in one transaction:

1. Create vault.
2. Mint 30 oTokens.
3. Call `exercise`, specifying the victim's vault and their own vault to be exercised on.
4. Redeem the underlying in their own vault.

The attacker has to obtain 30 oTokens before the attack; in the case above the attacker bought the oTokens on Uniswap just prior.

### Does this attack work on non-ETH puts?

No. If the underlying is an ERC20 token, `msg.value` is not used; instead the underlying ERC20 is transferred into the contract to the right vault on each internal call. ERC20s are pulled from the user into the contract on each internal `exercise` call, whereas ETH is pushed by the user (`msg.value`) on the first external call, and each consequent internal call merely checks that the pushed ETH amount matches the amount needed.

### Response

**Couldn't Opyn have turned the exploit off?** Opyn is permissionless and decentralized by design; its contracts cannot be turned off or disabled. The team took action as aggressively as possible: buying additional put oTokens to prevent further attacks, removing the ability for put oTokens to be sold, and white-hacking existing put sellers' vaults.

**Increase exercise fee.** Since the attacker exploited the exercise function, raising the fee the protocol receives on each exercise let Opyn recover some funds as a fee; it was raised to **10%**, the maximum. Raising the fee reduced profitability of both attack vectors.

**Pull liquidity and buy put oTokens.** Opyn recognized an attacker needs oTokens and anyone holding them could replicate the attack. It removed liquidity from the ETH Put pools on Uniswap to prevent buying these oTokens, removed the ability to buy ETH Puts on the opyn.co website, and offered to purchase all ETH Put oTokens outstanding at the time of the exploit for 20% above Deribit's best ask price.

**White-hack #1.** The goal was to rescue as much user funds as quickly as possible. Rationale: use the limited admin privileges to remove money from vaults by **liquidating all vaults with USDC collateral in them**, atomically:

1. The admin increases the minimum collateralization requirement for all vaults to infinitely high and sets the liquidation factor to **100%**. The admin also sets the liquidation incentive to **20%**. This makes all vaults undercollateralized, fully liquidatable, and pays the liquidator a 20% incentive.
2. Using all the oTokens taken out from the liquidity pools, the team liquidates as many vaults as possible. It needed only about **80%** of the oTokens a vault had issued to fully liquidate it because of the 20% liquidation incentive.
3. The admin decreases the minimum collateralization ratio back to 100% at the end of the process and sets all liquidation parameters back to 0.

The issue with this strategy: the team needed oTokens and did not have all in circulation. It had most of the oTokens for the ETH $330 Put and ETH $200 Put, but significantly fewer for the ETH $180 Put. For the ETH $270 Put, the attacker owned about **40%** of all oTokens in circulation, so the team couldn't liquidate and remove a significant amount of USDC collateral — hence it started trying to buy back oTokens to liquidate more vaults.

**White-hack #2.** The goal was to remove and secure all remaining funds. Same mechanics as #1, except in step 1: because the team had no additional oTokens, the admin took out a **flash loan to mint a large number of oTokens**. Steps 2 and 3 were the same; the team was able to liquidate the admin vault created in step 1 because it had at least 80% of the originally minted oTokens by the end of the liquidations of user vaults.

The only funds not drained: **1,080 USDC** from the attacker's vault and **151.162 USDC** from vaults that had not issued any oTokens (they could not be liquidated). Owners of vaults that had not issued oTokens can still redeem their collateral normally through the protocol.

### Why wasn't the issue with the exercise function caught at audit?

Opyn had implemented a **proportional exercise** function that it sent to audit: it worked by proportionally removing collateral from the total supply of collateral from all option sellers. While the code was at audit, in testing, the team realised there was an issue with how proportional exercise was implemented: it forced all option sellers to wait till expiry to withdraw underlying, which was strictly worse for sellers (they could lose a lot more if they had to wait to redeem and sell their underlying while it crashed). Opyn reported this to Open Zeppelin as a bug, changed the code, and re-sent the new commit to Open Zeppelin. Having been sent after the audit had already begun, the new commit was **not in the final version audited**. Opyn calls this a communication failure on its part for not clearly flagging that the change should be in scope.

### What Opyn will do in the future

- **Testing and review**: whole team reviews the spec and tries to attack it before code is written; every line of Solidity written and reviewed by at least 3 Opyn developers, then independently reviewed by external auditors; define and test all high-level workflows and error flows; define critical testing scenarios before writing tests; an internal breakathon before mainnet releases; verify system invariants with Trail of Bits' Echidna.
- **Pause**: introduce pause / emergency shutdown functionality.
- **Audits**: release fully audited code and make no changes post-audit without review; continue working with firms such as OpenZeppelin and Trail of Bits.
- **Bug bounty**: increase rewards by 50% to **$15k** for high vulnerabilities and **$60k** for critical vulnerabilities.
- **Responsiveness**: improve responsiveness to bug reports; make users aware they can email security@opyn.co; set up an urgent Discord channel; set up alerting from the security email and urgent channel.
- **Monitoring**: 24/7 monitoring for suspicious transactions; dashboards to know how much money is in the system at every moment and to access snapshots of the system state.
- **Security advisors**: engage advisors to improve security processes.

Opyn also says it was considering launching WETH puts within two weeks (WETH being an ERC20, unlike ETH), fixing the vulnerability in the v1 ETH puts, adding admin pause functionality, and re-auditing code outside the Open Zeppelin audit's scope. ETH puts would only be live after the audit process.

---

## 2. PeckShield — "Opyn Hacks: Root Cause Analysis" (rewrite)

Starting at 09:25:54 AM UTC on 4 August 2020, the decentralized insurance product Opyn was attacked by exploiting its flawed handling of ETH reception in the Opyn ETH Put smart contract (`0x951d51baefb72319d9fbe941e1615938d89abfe2`). Opyn published a Medium post about the incident; PeckShield elaborates the technical details.

**Summary.** The hack was done by calling `exercise()` with more than two vaults with ETH as the underlying assets. Since the implementation treats the same batch of ETH received as multiple batches of ETH receptions, the attacker re-uses that batch of ETH to retrieve the collateral USDC and make profits.

**Details.** Opyn allows anyone to **exercise** a vault with adequate underlying assets and oTokens. By burning the oTokens and taking in the underlying assets, the `OptionContracts` pays out collateral assets to the caller of `exercise()`.

```solidity
function exercise(
    uint256 oTokensToExercise,
    address payable[] memory vaultsToExerciseFrom
) public payable {
    for (uint256 i = 0; i < vaultsToExerciseFrom.length; i++) {
        address payable vaultOwner = vaultsToExerciseFrom[i];
        ...
        if (oTokensToExercise == 0) {
            return;
        } else if (vault.oTokensIssued >= oTokensToExercise) {
            _exercise(oTokensToExercise, vaultOwner);
            return;
        } else {
            oTokensToExercise = oTokensToExercise.sub(vault.oTokensIssued);
            _exercise(vault.oTokensIssued, vaultOwner);
        }
    }
    ...
}
```

`exercise()` loops through the given list of vaults, `vaultsToExerciseFrom[]`, until `oTokensToExercise` is consumed, invoking `_exercise()` in each iteration.

Inside `_exercise()` the Opyn ETH Put contract takes in the underlying assets and burns oTokens before paying collateral out. For ERC20 assets it calls `transferFrom()` (line **1882**) to take the assets from `msg.sender` to `address(this)`. When the underlying is ETH the handling is totally different: `msg.value` is the amount of ETH carried by the current transaction, collected by the contract's payable interface (`exercise()`). By checking `msg.value == amtUnderlyingToPay` (line **1879**), the contract ensures it has received `amtUnderlyingToPay` of ETH. But `_exercise()` can be invoked multiple times in the loop, so the **same `msg.value`** is reused in the second and further `_exercise()` calls in the same transaction — even though only the first batch of ETH is received.

PeckShield's Figure 3 shows the exploit transaction `0xd06378b73536e7718895069a5219855774d362db47312dc304dfd4b6e39ef000` on Bloxy: the bad actor intentionally called `exercise()` on two vaults with **150 oETH tokens** and **75 ETH**. The two **24,750 USDC** transfers show how the 75 ETH collateral was reused.

**Mitigation.** When dealing with ETH reception, use a local variable (e.g. `msgValue`) to keep track of `msg.value` so the contract can calculate and book-keep how much ETH has been taken. In addition, `address(this).balance` can be used to check whether the contract has enough ETH as indicated by `msg.value`.

---

## 3. SlowMist — "Detailed Analysis of Opyn Contract Being Hacked" (rewrite)

On 5 August 2020 (UTC+8) the Opyn contract was hacked. SlowMist examined one of the attack transactions, `0xa858463f30a08c6f3410ed456e59277fbe62ff14225754d2bb0b4f6a75fdc8ad`: in that transaction the attacker used only **272 ETH** to end up with **467 ETH**.

Using the OKO browser to trace the transaction shows the attacker contract received USDC through two `transfer` calls inside the `exercise` function. Looking at the code:

- `exercise` allows multiple `vaultsToExerciseFrom` to be passed in, then calls `_exercise` in a `for` loop for each vault.
- In `_exercise`:
  1. First checks whether it is within the exercise period (naturally yes).
  2. Checks whether `vaultToExerciseFrom` has created a vault — note this only checks whether a vault exists.
  3. Checks the incoming `oTokensToExercise` value. In the OKO trace the attacker passed `0x1443fd000` (**5,440,000,000**), which passes the checks.
  4. Computes the amount of ETH to be consumed.
  5. Computes the amount of collateral and the fee to be paid.
  6. Checks whether the underlying is the ETH address. Since `isETH` is true, it enters the `if` branch instead of the `else`: both `amtUnderlyingToPay` and `msg.value` in that branch are user-controllable.
  7. Burns `oTokensToExercise` and calls `transferCollateral` to transfer USDC to the caller of `exercise`.

The two key points are step 2 and step 6: it is only necessary that the passed `vaultToExerciseFrom` has created a vault, and that `amtUnderlyingToPay` equals `msg.value` — all relevant parameters are attacker-controlled.

### Verifying the attack

1. The exercise period check is obviously affirmative.
2. The `vaultToExerciseFrom` values passed by the attacker are:
   - `0xe7870231992ab4b1a01814fa0a599115fe94203f`
   - `0x076c95c6cd2eb823acc6347fdf5b3dd9b83511e4`
   
   Both addresses created vaults.
3. The attacker calls `exercise` with `oTokensToExercise` = `0x1443fd000` (5,440,000,000), `msg.value` = **272 ETH**, and `vaultsToExerciseFrom` = the two addresses above.
4. Since the oToken created by the attacker beforehand was `0xa21fe800` (2,720,000,000), and `vault.oTokensIssued` (2,720,000,000) is less than 5,440,000,000, the `else` branch of `exercise` executes: `oTokensToExercise` becomes 2,720,000,000, then the first `msg.value == amtUnderlyingToPay` check is certainly true.
5. Because `vaultsToExerciseFrom` passes two addresses, the `for` loop executes `_exercise` twice, so `transferCollateral` transfers USDC to the attacker contract twice.

### Complete attack process

1. The attacker's contract calls `createERC20CollateralOption` on the Opyn contract to create an oToken.
2. The attack contract calls `exercise` and passes the created vault address.
3. The `for` loop calls `_exercise` twice.
4. `_exercise` calls `transferCollateral` to transfer USDC to the caller — twice.
5. The attack contract calls `removeUnderlying` to transfer out the previously paid ETH.
6. The attacker gets back the ETH invested and additional USDC.

Addresses: attack contract `0xe7870231992Ab4b1A01814FA0A599115FE94203f`; Opyn contract `0x951D51bAeFb72319d9FBE941E1615938d89ABfe2`; attack transaction (Part 1) `0xa858463f30a08c6f3410ed456e59277fbe62ff14225754d2bb0b4f6a75fdc8ad`.

### Suggestions

The attack mainly exploits the flaw that `_exercise`'s check on `vaultToExerciseFrom` only verifies the vault has been created, without verifying whether `vaultToExerciseFrom` is the caller. The attacker can therefore pass any existing vault address. SlowMist recommends:

1. Make authority judgments when handling user-controllable parameters; restrict `vaultToExerciseFrom` to the caller.
2. Add a contract suspension function and an upgradeable model in the early stage of a project, or before completing multiple rigorous audits, so remaining funds can be effectively protected in a black swan event.

---

## Addendum — the registry reproduction in numbers

The registry entry `2020-08-Opyn_exp` reproduces the attack at block 10,592,516 on the oToken `0x951D51bAeFb72319d9FBE941E1615938d89ABfe2`:

- The attacker starts with 68,504.68 USDC.
- Step 1: `addERC20CollateralOption(300_000_000, 9_900_000_000, attacker)` — mints **300 oTokens** (3e8, 8 decimals) against **9,900 USDC** of collateral in the attacker's own vault.
- Step 2: `exercise{value: 30 ether}(600_000_000, [attacker, 0x01BDb7Ada61C82E951b9eD9F0d312DC9Af0ba0f2])` — requests 600 oTokens across two vaults. The loop calls `_exercise(300 oTokens, vault)` twice; each call computes `amtUnderlyingToPay = 30 ETH` and passes `msg.value == 30 ETH`, so each pays out **9,900 USDC**: 19,800 USDC in total for one 30-ETH payment.
- Step 3: `removeUnderlying()` returns the 30 ETH credited to the attacker's vault.
- End balance: 78,404.68 USDC — a profit of **+9,900 USDC** with the 30 ETH returned.
