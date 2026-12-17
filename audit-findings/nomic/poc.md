Nomic — proof of concept

No exploit script was published: the attacker's tooling never surfaced, Nomic's chain halted on 2026-09-07 and
its explorer has limited address-level visibility, and no reproduction repository exists. What is available is
the on-chain record, reconstructed by Rarma and reconciled against Osmosis's own governance proposal of
2026-09-10; it is specific enough to be replayed against the code in src.md by hand.

On-chain record (all times UTC)

  2026-06-25 21:50:03.614   Nomic block 33137470 carries transaction
                            BEE54496B351A018D092779FE6C833238E1CDF965FE9761A572934F37932E028:
                            25 identical MsgTransfer messages on a fee-exempt path, in one transaction,
                            at a total fee of 1,000,000 µsat (IBC_FEE_USATS).
  2026-06-25 21:50:08       Osmosis block 64910685 credits all 25 packets, sequences 9286 through 9310 on
                            channel-1 to channel-6897, each for 162,602,409,537,873 µsat = 1.626024 BTC.
                            25 x 1.626024 = 40.650602 BTC of nBTC with no bitcoin behind it. The packets
                            arrived in six relayer transactions and were proved against a single Nomic block.
  recipient                 osmo1wq76r2mhqsa9yaygghuwyq4wy6dcsgf8vtzltn (same 20-byte account also present as
                            noble1wq76r2mhqsa9yaygghuwyq4wy6dcsgf8vny890 and
                            axelar1wq76r2mhqsa9yaygghuwyq4wy6dcsgf8q788kq)
  sender field              nomic1kq2rzz6fq2q7fsu75a9g7cpzjeanmk685ak9g7 on all 25 packets (the channel escrow
                            account), while the signer of the transaction was
                            nomic1wq76r2mhqsa9yaygghuwyq4wy6dcsgf8cgz4wt — sender and signer differ, which is
                            exactly what src.md §1 fails to reject.

  Why 1.626024: that is 98% of the 1.659208 BTC then sitting in the channel escrow. Each of the 25 packets
  moved 98% of a balance that never actually changed, so the escrow could fund the same amount 25 times.

Exit and disposition

  2026-06-25 21:59:14  1.0 nBTC -> 1.0 WBTC.eth.axl through Pool 1868 (allBTC transmuter), tx
                       FE5383D9586D0F416686B0D6EA35B40E189391A63EA77E2EE5698E7E217E47A1
  2026-06-25 22:02:46  7.0 nBTC -> 7.0 WBTC.eth.axl, tx F218AA30...D1301
  2026-06-25 22:11:27  8.0 WBTC.eth.axl IBC -> Axelar GMP -> Squid Router on Ethereum
  2026-06-25 22:12:35  10.0 nBTC -> 10.0 WBTC.eth.axl, tx 4F1DBB77...B96F
  2026-06-25 23:24:58  1.99940004 allBTC -> 112,509.461495 USDC -> Noble, tx 65BD688B...BE8E
  2026-06-28 18:33:44  6.16296736 WBTC.eth.axl -> Axelar GMP -> Ethereum
  2026-07-17 22:44:35  22.65060846827203 nBTC -> 22.65060846 allBTC, tx 8305D3D4...8D7E — then dormant
  Ethereum beneficiary  0x8f36fd9ffc0a8ca373aa7a4787292536a489d2b5 received 671.75412248 ETH and sent
                        671.10 ETH to Tornado Cash across 34 deposits (439.10 ETH on 06-25, 232.00 on 06-28)
  2026-09-07           Nomic halts at 07:02 UTC (checkpoint could not cover its own outputs and fees); the
                       backing check finds 0.746 BTC of reserve against 40.650602 nBTC minted
  2026-09-07 21:55     Osmosis emergency upgrade v31.1.0 freezes 22.650608 allBTC at the attacker's address

  Osmosis's own numbers: 110.570944 allBTC outstanding, 70.731198 BTC of real WBTC/cbBTC collateral,
  39.839746 BTC of it counterfeit nBTC, backing ratio 63.97%. Proposal 1044 passed 2026-09-20 (89.63% yes);
  v32 on 2026-10-27 moved the frozen shares to the Liquidity SubDAO and the 39.84 nBTC was withdrawn from the
  alloy on 2026-10-28, restoring 1:1 backing with 17.19 BTC of community funds.

What is not available

  - no attacker script, no relayer log, no Nomic-side reproduction;
  - no patch: Nomic's public repository has no commit for this bug (see audit.md, "Fix"), so the code in
    src.md is the current state of the default branch as of 2026-12-17.
