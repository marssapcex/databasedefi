What broke
EVAA’s master pool does not store each user’s balance. It only stores two aggregates per asset, total_supply_principal and total_borrow_principal, and updates them from the delta a user sub-account reports. On TON that report is a later message. The sub-account writes its own books first and tells the pool afterwards. If the pool then aborts, the sub-account is not rolled back unless the pool explicitly sends a fail message.
The abort is exit code 5, error::sys::integer_out_of_expected_range. Packing refuses a negative aggregate:

throw_if(error::sys::integer_out_of_expected_range, total_supply_principal < 0);
throw_if(error::sys::integer_out_of_expected_range, total_borrow_principal < 0);

The supply-success handler feeds that packer with an unchecked subtraction. A throw here reverts the whole master transaction, including any outgoing message, so the sub-account never hears about it:

int new_total_supply = total_supply_principal + supply_amount_principal;
int new_total_borrow = total_borrow_principal - repay_amount_principal;
// ...
asset_dynamics_collection~asset_dynamics_collection:set_packed(
    asset_id,
    s_rate, b_rate,
    new_total_supply,
    new_total_borrow,

    The same pattern is in the combined supply/withdraw handler: total_supply - reclaim and total_borrow - repay ([master-supply-withdrawal.fc](https://github.com/evaafi/contracts/blob/d9138cb24f03b53522774351aceb38c51a047eee/contracts/core/master-supply-withdrawal.fc) around lines 613 and 691). The master never checks that this user was the one who created that deposit or that debt. It trusts the reported delta.

The sub-account commits before the master agrees. On a plain supply it stores the new principal and only then messages the pool ([user-supply.fc](https://github.com/evaafi/contracts/blob/d9138cb24f03b53522774351aceb38c51a047eee/contracts/core/user-supply.fc) lines 83–115). The fail rollback does not restore a saved snapshot. It applies the reported delta to whatever the principal is now:

;; revert supply
if(supply_principal_amount != 0) {
    int new_supply_principal = user_principals.get_principal(supply_asset_id);
    int old_supply_principal = new_supply_principal - supply_principal_amount;
    user_principals~set_principal(supply_asset_id, old_supply_principal);
}
;; revert withdraw
{
    int new_withdraw_principal = user_principals.get_principal(withdraw_asset_id);
    int old_withdraw_principal = new_withdraw_principal + withdraw_principal_amount;
    user_principals~set_principal(withdraw_asset_id, old_withdraw_principal);
}

The fail message packs repay + supply and borrow + reclaim as those amounts. That equals the principal change only when around_zero_split in [utils.fc](https://github.com/evaafi/contracts/blob/d9138cb24f03b53522774351aceb38c51a047eee/contracts/logic/utils.fc) lines 48–64 was applied unchanged. The return_repay_remainings path forces the stored principal to 0 instead. Subtracting the unadjusted sum from that 0 produces a negative principal the master never recorded. A negative principal is a debt. That is the fake tsTON debt.

Once recorded debt is near zero, the next repay makes new_total_borrow negative, set_packed throws 5, and the master transaction dies with no fail message. The sub-account keeps the deposit. The next withdraw reports that deposit as reclaim_amount_principal, and the master does total_supply_principal - reclaim for a deposit it never added. Each round deletes recorded deposits. The tokens themselves move out and straight back in.

With recorded supply near zero and real borrows still outstanding, utilization is uncapped:

if (total_supply == 0) {
    utilization = 0;
} else {
    utilization = total_borrow * constants::factor_scale / total_supply;
}
// above target_utilization, slope_high applies to the whole excess
supply_interest = borrow_interest
    .muldiv(utilization, constants::factor_scale)
    .muldiv(constants::reserve_scale - reserve_factor, constants::reserve_scale);

    get_current_rates then does s_rate += s_rate * supply_rate * time / scale. The attacker’s real 100 tsTON principal, multiplied by that index, was marked as about 2.2 million tsTON of collateral. The oracle price of tsTON was never touched.
What the attacker did
On-chain times are 19 December 2026, UTC

AttackerUQB_jJSiF2cvY_2q6olrxnh81TVnMzubF5Vqcyder_9O9Y2HHelperEQAatIVrdQcPHEvBe5ETjKTUasrQ3mtyCLdCHjikzl4QdLHOMain poolEQC8rUZqR_pWV1BylWUlPNBzyiTYVoBEmQkMIQDZXICfnuRrWindow04:07–05:30. Main pool paused 06:51. LP, Alts, Stable paused after

    18 Dec, evening. The wallet is funded with about $19,860: 19.4 TON, 5,000 USDT from an exchanger, 14,844.92 USDT through Symbiosis.
    04:07. It buys 12,593 tsTON and 10,281 TON on STON.fi and deploys the helper.
    04:08. The helper supplies exactly 100 tsTON (about $90) to the main pool. That position is the one the index later inflates. [Supply tx](https://tonviewer.com/transaction/628c061ef112e596150ff6769af3c636353c24ab198e81a42615cfcfb01d4a9f).
    04:11–04:31. Two other sub-accounts are prepared. One receives dust, 0.000000099 tsTON. A failed supply/withdraw is rolled back through supply_withdraw_fail_process and leaves a fake tsTON debt. Repaying that debt is applied as total_borrow - repay against the pool’s real tsTON debt, which is pushed to about 0.
    04:34–05:16, about 390 rounds. Each round, as [Gram News](https://gramnews.org/articles/evaa-main-pool-drained-100-tston) read it off a sample transaction: dust stays on the first sub-account; 9,748.39 tsTON is withdrawn from the second, which holds none of its own; the same 9,748.39 tsTON is sent back and reported as a repayment. The sub-account ends the round flat. The pool books the withdrawal as deposits removed and the return as debt repaid. After recorded debt is already ~0, the repay hits exit code 5 and is dropped, while the sub-account is not told and keeps the position. About 2.84 million tsTON passes through. Recorded tsTON deposits go to nearly 0. The tokens never stay out of the pool.
    05:20. The tsTON supply rate is 1,837 against a pre-attack 0.80. The 100 tsTON principal indexes up to about 2.2 million tsTON of internal collateral.
    05:29–05:30, 72 seconds. Borrowed against that collateral: 796,299.64 USDT, 494,071.06 TON, 28,736.25 tsUSDe, 3,080.28 stGRAM, 1,115.41 jUSDT, 193.47 jUSDC. EVAA’s total is about $1.21 million. [USDT loan](https://tonviewer.com/transaction/c6a76f18b0fb044b972ebceb3a5e55ad75b5461ae3b69fc0c78114d5ac5e091c), [TON loan](https://tonviewer.com/transaction/18053b09e7bf6c70742272eddafcd45815593f261f399a91accb66172ec3fefc).
    05:30–06:13. USDT leaves in ~150,000 chunks to six new wallets and Symbiosis. TON and tsUSDe are sold on STON.fi and DeDust. About 1,208,473 USDT is bridged. At 05:59 the helper returns 9,879.79 tsTON.

Only the main pool’s books broke. Stable, LP and Alts were a different code version and still balanced. tsTON itself was fine: Tonstakers still matched 154.7 million TON against 129.8 million tsTON. Admin keys and oracle signatures were not involved.
What the audits caught, and what they did not

[Trail of Bits, 22 August 2025](https://github.com/trailofbits/publications/blob/master/reviews/2025-08-evaafinance-securityreview.pdf), v8, 8 engineer-weeks, fix review 16–18 July 2025. The four files above are the exact bytes in Appendix I.

TOB-EVAA-1MediumPause skips some opcodesResolvedTOB-EVAA-2MediumNew upgrade config not storedResolvedTOB-EVAA-3MediumTON supply locked if the gas check failsResolvedTOB-EVAA-4InfoBorrow amounts rounded the wrong wayResolvedTOB-EVAA-5InfoOrigination fee after the collateral checkUnresolved, accepted as designTOB-EVAA-6InfoSupply-cap bypass via return_repay_remainings_flagResolvedTOB-EVAA-7HighLiquidation fee check locks the user contractResolvedTOB-EVAA-8InfoLiquidation-threshold changes hit open positionsUnresolved, accepted as designTOB-EVAA-9InfoRounding of negative present/principal valuesResolved

They did review this surface. Transaction ordering was rated Satisfactory, with TOB-EVAA-6 as the race they kept. TOB-EVAA-7 is the same shape in liquidation: master and user disagree, user stays locked. TOB-EVAA-3 is a failed message that does not return the funds. TOB-EVAA-9 is rounding across the zero line, next to around_zero_split.

They did not follow the consequence of an optimistic user write plus a master throw 5 with no fail message: a principal the pool never counted, a repay that erases real total_borrow, a reclaim that erases real total_supply, then an uncapped borrow/supply index. Utilization and the interest kink are not in the report at all.

Quantstamp’s certificate is the [July 2024 v6 review](https://certificate.quantstamp.com/full/evaa/df7aa699-793b-49f7-b348-1f78e9ca9870/index.html), commit 55096cf1. That is not the v8 tree ToB hashed. “Both firms missed it” is EVAA’s sentence. On the code that actually ran, the firm that had these files was Trail of Bits.