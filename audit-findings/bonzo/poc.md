Bonzo Lend / Supra — the attack, step by step

No PoC repository was published. The trace below is reconstructed from the on-chain transaction the
incident reports identify, plus Supra's and Bonzo's post-mortems; every time, hash and amount is
quoted from those reports and none is estimated. All times are UTC, 2026-07-11.

The instrument

    a pull-oracle          Supra 0.0.4323024 — anyone may submit a signed price
    its verifier           Supra 0.0.4323006 — BLS over BN254 via precompile 0.0.8
    the consumer           Bonzo LendingPool 0.0.7308459 via adapter 0.0.7308480
    the pair               425 SAUCE / wHBAR — priced by that oracle and by nothing else
    the capital            250 SAUCE of dust, for a position to hang the borrows on

Step 0 — recon (00:39:53 to 00:40:00)

    Deposit 250 SAUCE through the LendingPool proxy. Then wait for a legitimate update and copy its
    layout: which committee ID real updates name (1), how the payload is hashed, where the
    committeeHash sits in calldata. The attacker is the *caller* of the update, which means the
    attacker also picks the committee ID the verifier will look up.

Step 1 — the forged update (00:51:39.646)

    Call the oracle with:

      committeeId     2
                     → Supra's on-chain map holds committee 1 only; the lookup for 2 returns
                       all-zero bytes instead of reverting. An absent key becomes a key of zeros.
      committeeHash   0xd4e6b48aef731cc8cd74b25fbaec267ff8a6269aea1f4be4ee19dda5ecbf3f7f
                     → present in the call so the update looks like every other update
      signature       0x0000…00  (64 bytes — x = 0, y = 0, the G1 point at infinity)
      payload         SAUCE/wHBAR = 1e30   (1 followed by thirty zeros)

    Inside the verifier: sig = O, pk = O, and the equation

      e(sig, G2) = e(H(m), pk)   becomes   e(O, G2) = e(H(m), O)   becomes   1 = 1

    The pairing precompile at 0.0.8 returns 1. The verifier returns success. Nothing in the path
    asked: is the public key the identity? is it on the curve? does committee 2 exist? is 10^30 a
    price?

Step 2 — the borrows (00:51:47 and 00:51:57, eight and eighteen seconds later)

    6,634,528.202695 USDC          borrowed against SAUCE collateral marked at 10^30 HBAR
    34,518,389.36109841 WHBAR      borrowed on the same valuation

    Both leave the pool as real assets: HTS tokens transferred to an account the attacker controls.
    The collateral behind them is 250 SAUCE.

Step 3 — the exit (~$5.25M, immediate)

    Bridges the proceeds off Hedera over LayerZero — about 2.36K ETH and 15.58 WBTC to Ethereum.
    This leg is not returned.

Step 4 — the copycat and the clean-up (01:11 to 05:50)

    01:11–01:36   a second wallet repeats a smaller version of the same borrow (~$1M), then
                  self-identifies as a white-hat and repays in full
    01:36         the next honest oracle update restores SAUCE to ~0.1964 HBAR — the market had
                  been trading there all along; only the feed had moved
    01:41         Bonzo pauses the LendingPool
    05:50         Bonzo pauses the Points programme

    Protocol loss reported at ~$9,050,000; TVL $14.3M → ~$3.06M, a 78% drawdown in one hour.

Why it needs no capital and no coordination

    The sequence has three properties that make it cheap: no flash loan (the 250 SAUCE is dust),
    no market manipulation (the AMM price is never touched — only the number the protocol reads),
    no timing race (the borrow happens in the same slot the price is written, and every honest
    keeper is still asleep at 00:51 UTC). One forged boolean, two borrows.

The arithmetic worth remembering

    For a signature of zeros and a key of zeros, the pairing check is not fooled — it is answering
    a true statement. e(O, X) = 1 for every X. The verifier's contract was "return true iff the
    committee signed this hash", and its implementation was "return true iff the pairing product
    is 1". Those two are the same statement only if the points are non-degenerate, and nothing
    enforced that.
