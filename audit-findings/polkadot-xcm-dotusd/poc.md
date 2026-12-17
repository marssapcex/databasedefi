Polkadot Asset Hub — how a supply figure becomes a price, then DOT

§1 the message, §2 the mispricing arithmetic, §3 the extraction, §4 the rescue, §5 verified vs reported vs reasoned.

================================================================================
§1  The message

An XCM program is a list of instructions executed on the destination chain. The attack uses one instruction:

    WithdrawAsset( [ (dotUSD, 1_000_0000000000), (ForeignAsset_X, 1) ] )

`WithdrawAsset` iterates the asset list in the order given and calls the asset transactor's
`withdraw_asset_with_surplus` for each. The message is built so that:

  - the dotUSD entry sorts first and succeeds — origin account debited, a `fungibles::Credit` placed into `withdrawn`
    (the local that lives outside the transactional closure, src.md §1);
  - the second entry cannot succeed for anyone (an asset the sender does not hold, or one the transactor rejects);
    `?` returns `Err`.

Result of one message, pre-fix:

    storage (rolled back)     origin's dotUSD balance: debited, then restored. Net zero.
    storage (not rolled back) pallet-assets total supply of dotUSD: -= 1_000_0000000000
                              (the `Credit` dropped at the end of the arm → DecreaseIssuanceWithEvent)
    net effect                supply down, every balance unchanged. Cost of the message: fees.

The nesting depth is a message-format detail, not a mechanism: a program can nest failing instructions inside
`ExecuteWithOrigin`-style wrappers so that 20 failures ride along in a single message. The on-chain record on
24 October is 203 bridge messages in five bursts, each carrying 20 nested failing withdrawals; a single message at
14:43 UTC erasing exactly 1 dotUSD was the confirmation.

================================================================================
§2  The arithmetic that turns it into a price

dotUSD on Asset Hub is a `pallet-assets` asset. Reserves are read through `reducible_balance`, which ends with:

    Ok(amount.min(details.supply))

Under correct accounting `balance ≤ supply` always, so `min` never binds. After the attack:

    recorded supply        153,884
    real balances          4,213,885 across 63 accounts         (block 22,326,776, Fellowship PR #1334)
    pool's real dotUSD     ~2.73M → and the pool prices min(balance, supply) ≈ 153,884

So the pool believes its dotUSD reserve is ~0.45% of what it holds. A constant-product pool with a reserve
understated by ~27× quotes DOT far too cheaply per dotUSD: to buy X DOT you need roughly X·k/reserve_A of dotUSD,
and reserve_A is the fake small number, so the DOT comes out at a fraction of the market price. The pool is not
broken in the AMM sense — its arithmetic is correct on wrong inputs. It is being fed a lie by the asset pallet.

PSM makes the lie liquid: mint dotUSD 1:1 against USDT at the Peg Stability Module, feed it to the pool, take DOT
out at the fake price, and (for the arbitrageur who wants to stay dollar-neutral) redeem whatever dotUSD comes back
for USDT at 1:1. The 4.21M USDT backing in the PSM was never touched, which is exactly why dotUSD stayed solvent
while the pool did not.

================================================================================
§3  The extraction, in numbers

    24 Oct 14:43   single message, 1 dotUSD erased — bug confirmed
    24 Oct 16:05   203 Snowbridge messages in 5 bursts, ×20 nested failures → 2.48M dotUSD erased
                   bots buy the mispriced DOT in the block after each burst; pool 2.63M DOT → 1.28M DOT
    26 Oct 01:07   4 more bursts → another 1.58M dotUSD erased (attacker relaying for itself)
    total          4,060,101 dotUSD erased from supply; pool left ~46,000 DOT + ~4.0M dotUSD it does not
                   believe it holds

    Treasury      roughly $1.38M of DOT value gone (Parity), ~$1.3M in the Fellowship's first statement
    recovered     ~$280,000, from arbitrage bots run by known ecosystem partners who reported their own
                  abnormal yields and cooperated → net ~$1.1M
    counterfactual ~$5.4M had the remaining pool not been emptied deliberately at 15:43 on 26 Oct

================================================================================
§4  The rescue, which is a use of the bug in the protocol's favour

By 26 October the fix had stopped *new* burns but had not restored the supply figure, so the pool was still
mispriced and still held ~$4M extractable by anyone with a wallet. There is no extrinsic to set `TotalIssuance`, so
the accounting could only be repaired by a runtime migration (shipped in 2.5.2 on 30 October). In the meantime a
Fellowship member (on-chain identity `bkchr`) did the only thing that could secure the funds: use the mispricing
deliberately.

    loop 55 times:
        mint dotUSD with USDT at the PSM (1:1)        → raises recorded supply
        swap DOT out of the pool at the now-sane price
        redeem the dotUSD back at the PSM             → lowers recorded supply again
        swap a small amount of dotUSD back to recover the DOT spent on the round trip

The result was 3.95M dotUSD pulled out of the pool into a controlled account, held pending return to the Treasury,
with the Treasury down $1.4M instead of $5.4M. The recovered dotUSD went back to the Treasury; on 30 October the
recorded supply again matched the 4.21M USDT reserve.

================================================================================
§5  Verified, reported, reasoned

    verified from source     the pre-fix `WithdrawAsset` scoping (src.md §1), the correct sibling arm (src.md §2),
                             the fix diff and the regression test (src.md §5-§6), `reducible_balance`'s
                             `amount.min(details.supply)` (src.md §4)
    reported, and consistent Parity's incident review (2026-11-02, forum), the Fellowship statements of 26/27 Oct,
    with each other           the Zealynx technical review (2026-11-03), Rekt's reconstruction, PR numbers and
                             dates (#10384 on 16 Feb, #11910 merged 25 Jun, #13531 on 22 Oct, runtimes 2.5.1 and
                             2.5.2 with referendums 1960/1961), the burst counts, the $1.381M / $1.3M / $280k
                             figures, the 153,884 vs 4,213,885 supply figure, the 55-iteration rescue
    reasoned here            the AMM arithmetic in §2 (a reserve understated ~27× misprices a constant-product
                             pool), and the reading of the credit's `Drop` as a state transition. The AMM maths is
                             generic; the exact pool implementation was not fetched
    explicitly not claimed   that the party who sent the WithdrawAsset messages also captured the arbitrage — Parity
                             says on-chain evidence does not establish it, and the recovery came from third-party
                             bots returning profits

There is no exploit binary in this folder for a good reason: the "exploit" is one XCM instruction with a failing
second asset, and the fix's own test (src.md §6) is a smaller version of it. Anyone can reproduce the supply leak on
a local chain at `eff6017465e6` in a few minutes; reproducing the *money* additionally requires a mispriced pool and
a PSM, which is the economic half of the finding.
