Neutron — three attempts, eleven messages, twenty thousand dollars

No exploit repository was published; no exploit code was needed. The attacker's entire toolchain is: a text proposal with eleven
messages, a CosmWasm code upload, and a market buy on a dying token. §1 timeline, §2 the vote arithmetic, §3 the payload, §4 the
money, §5 the counter and the recovery, §6 provenance.

================================================================================
§1  Timeline (UTC), with the attacker's own preparation visible
================================================================================

    2026-08-24        proposal #5, "TestProp: Preparation for AIATO: AI Agent Takeover", submitted with the same
                      admin-transfer messages. **Rejected**: 0.32M YES vs 10.42M NO.
    2026-09-12        proposal #7, same payload, submitted by neutron1dd25c4sshelrpfs0433apg24c5phrhk8l6n605.
                      Opposed heavily.
    2026-09-18        the attacker's Cosmos Hub key sends 1 ATOM to the Neutron wallet that will eventually carry the
                      decisive stake — a link between the two keys, made three days early. It is swapped to NTRN,
                      staked, and used to vote YES on #7.
    2026-09-19        proposal #7 withdrawn; the identical messages resubmitted immediately as **#9**, on the
                      **expedited** track (3-day vote, 67% threshold, 1M NTRN deposit).
                      Summary sells it as an AI governance experiment: "Autonomous AI agents will take operational
                      control of a live testnet."
    2026-09-21 15:16  second wallet neutron15m3hh904d0cwe4t69ec2w5cmc8535gkxwhgrp5 (5.09M NTRN accumulated 9-21 Sep)
                      votes YES.
    2026-09-22 01:18  attacker uploads code_id **5399**, containing `withdraw_all { recipient }` — before the vote ends.
    2026-09-22 02:13:10  31,620,000 NTRN staked by neutron1ekgfga6vv4zdrrjn3dux6f62fuzektfndgaehm,
                      bought with 20,199 USDC. Eleven minutes before the tally.
    2026-09-22 02:24  **#9 passes**, ~82% yes (37.31M YES vs 8.26M NO/veto).
    2026-09-22 02:38–03:04  ten `MsgMigrateContract` calls to code 5399, each followed by `withdraw_all`.
                      Astroport Treasury received admin but was never drained.
    2026-09-22 05:19  attacker pays the second voting wallet **1,000 USDC** — three hours after the drain.
    2026-09-22 07:43  Neutron stops producing blocks.
    2026-09-22 11:18  Cosmos Hub halts at block 33,086,740.
    2026-09-23 12:00  Hub restarts on Gaia v28.3.0; its first committed block moves 1,227,121 ATOM (~$2.1M) out of the
                      attacker's address into a 4-of-6 validator multisig, without a signature from that account.
    2026-09-25 13:28  Neutron resumes with the recovery release.
    2026-09-29        Solva (Neutron's security maintainer) publishes the post-mortem.

The first two failures are the most under-reported part of the story. The attacker did not find a novel bug; he found that a
proposal rejected at 3% support on 24 August passes at 82% five weeks later if you buy the electorate first.

================================================================================
§2  The vote arithmetic

    31,620,000 NTRN × ~$0.00064 average  =  $20,199        (mostly bought out of Astroport pools)
    NTRN market price at the time        ≈  $0.00027       (ATH $1.97 → −99.99%)
    stake arrived                        02:13:10 UTC, 11 minutes before close
    share of YES supplied by that stake  84.7%
    two attacker-linked wallets          36.71M of 37.31M YES  ≈ 98%
    without them                          ~0.6M YES vs 8.26M NO — the proposal fails, exactly as #5 had

The average purchase price being ~2.4× the quoted spot is not an error in the reporting: a $20K buy of a token this thin and this
dead is itself the price move. Half the tokens came from Astroport pools that he then drained — a circular trade where the same
liquidity supplied his voting power and his first withdrawal.

================================================================================
§3  The payload

    messages: 11 × MsgUpdateAdmin {
        sender:    neutron1dd25c4sshelrpfs0433apg24c5phrhk8l6n605
        new_admin: neutron1dd25c4sshelrpfs0433apg24c5phrhk8l6n605
        contract:  8 Astroport + 2 Drop + 1 Neutron investor vesting contract
    }

    then, as the new admin: 10 × MsgMigrateContract { code_id: 5399, msg: {"migrate_to_v2":{}} }
    then, against each:    withdraw_all { recipient }

What made those messages legal is not a flaw in the contracts — it is src.md §2-§3: gov is the wasm authority, and the authority's
`CanModifyContract` returns `true`. Astroport's and Drop's own admins (multisigs) were never consulted and had no veto. The proposal
text talks about AI agents; the messages talk about admin. Two different languages in one object, and the vote was cast on the text.

================================================================================
§4  The money, reconciled across four sources

    notional exposure (GoPlus / SlowMist / Protos)        $9.3M – $9.5M   ← what the ten contracts held
    withdrawn, valued in the post-mortem                  ≈ $6.24M
        of which: 2.85M USDC, 1.72M ATOM, 803,955 DYDX, 95.2M NTRN, 370.3M ASTRO, axlWETH, wstETH
    secured                                               ≈ $4.01M  (64%)
        $1.86M never left Neutron (IBC rate limiter held 1.67M USDC + 14.09 axlWETH)
        $2.15M of ATOM on the Hub (1,227,121 ATOM moved at restart)
    lost                                                  ≈ $2.23M
        1.18M USDC, ~496,000 ATOM sold via THORChain/Osmosis, DYDX, wstETH, 6 WETH
    attacker's parked proceeds                            794.05 ETH at an Ethereum address, unmoved since 23 Sep

The "$9.4M" that circulated on the day is the right number for *exposure* and the wrong one for *loss*. The honest summary is:
a $21,199 outlay, a $9.4M reach, $6.24M moved, $4.01M clawed back, ~$2.2M gone — with most of the clawback achieved by halting two
chains and editing one balance.

================================================================================
§5  The counter, and why it is uncomfortable

Nothing on Neutron stopped the drain. The ten migrations and withdraw_all calls completed in 26 minutes; the halt came five hours
later. What limited the damage was:

  1. **A chain halt** (Neutron, 07:43 UTC) — the maintainer and validators deciding to stop producing blocks.
  2. **A second chain halt** (Cosmos Hub) and, at restart, an **unsigned balance move**: 1,227,121 ATOM taken out of the attacker's
     account into a 4-of-6 multisig by a one-time state change in the upgrade, not by a transaction.
  3. **A recovery release** on Neutron that restored the eleven contracts to their original code and admins, moved never-bridged
     assets to a community multisig, deleted the purchased stake, locked both accounts and froze delegations.
  4. Later, a Hub proposal to refund that ATOM drew about **95% NoWithVeto**.

Items 1-3 are the governance-capture problem restated from the other side: a small set of operators can halt a chain, edit balances
and rewrite contract code. It saved 64% of the money. It also means the honest description of who controls a contract on Neutron is
not "the admin" and not "the token holders" but "the validator set, the maintainer, and whoever can coordinate a restart" — a strictly
more centralised authority than the one that was attacked, and one that answers to no vote at all.

One loose end worth flagging: THORChain refunded 168,990.9 ATOM from an unfilled swap, valued at ~$294K in one source and reported
elsewhere as reaching the attacker's Hub address seven minutes after restart and being sold on Osmosis for ~$266,800. The two accounts
are not reconcilable from public data; this folder reports both and picks neither.

================================================================================
§6  Provenance

    source-quoted (verbatim)     Neutron's wasm authority wiring (src.md §1); wasmd's authority policy and `return true`
                                 (src.md §2-§3); the legacy handler passing `nil` as admin (src.md §3); the message shapes (§src.md §4)
    reported by analysts        the timeline and every address above (Rarma's on-chain reconstruction, GoPlus Security, PublicAML's
                                24 Sep investigation, Unchained, The Block-adjacent coverage); the governance parameters
                                (3-day expedited vote, 67%, 1M NTRN); the vote split (37.31M / 8.26M; 84.7%; 98% from two wallets)
    reported by the operator    the 29 Sep post-mortem by Solva: $6.24M withdrawn, $4.01M secured, $2.23M lost, and the asset list
    derived here                the $-per-token averages in §2, the "0.6M YES without the two wallets would have failed" restatement,
                                the 26-minute execution window, and the comparison in §5
    explicitly not claimed      who controlled the 20,199 USDC before it reached Noble (it came from Secret Network, where it was
                                unwrapped from sUSDC — Secret hides the funder, and neither PublicAML nor this folder guesses), and the
                                identity behind the KuCoin/Bybit withdrawals that funded the Ethereum leg
