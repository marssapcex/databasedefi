Balancer — what was actually done, and what a diff would have said

There is no patch to quote for the vulnerable code. Balancer's Linear Pools were deployed in 2021-22,
are not upgradeable, and — unlike the V5 Composable Stable Pools — have no Recovery Mode, so they
could not be paused. Balancer's own account of the incident says as much: the remediation was
redeployment and migration, not a fix in place. What follows is what the primary sources record, in
order, and then the code-level rule the case establishes.

================================================================================
1. The report and the reward
================================================================================

  From Immunefi's bug-fix review of the case:

    "On August 11, 2023, whitehat GothicShanon89238 submitted a critical vulnerability to Balancer via
    Immunefi, which consisted of a rounding error of ERC4626LinearPools combined with flashSwap. At the
    time of the submission, all value in Boosted Pools could be drained by the attack, which was 20% of
    Balancer's $1 billion TVL at the time."

    "Balancer paid out a bounty of 1,000,000 USDC to the whitehat for the bug … This reward is the
    highest bounty Balancer has awarded."

  From Balancer's own post of 2023-09-14, on the related rate-provider finding:

    "Balancer Labs received a report from GothicShanon89238, through the Immunefi platform, that some
    types of rate providers could be manipulated outside of pool joins or exits (e.g., through direct
    'donation' of main tokens) … GothicShanon89238 was awarded a bounty of $130k USD for responsible
    disclosure, submission of the report, and helping to define the final scope of the vulnerability
    (which involved multiple proof-of-concept iterations)."

  Two sums, two reports, one researcher, same engagement. The $130k is documented by Balancer for the
  donation/rate-provider report; the $1M is documented by Immunefi for the linear-pool rounding bug.
  Both are recorded here; neither is presented as the other.

================================================================================
2. The mitigation ladder, in the order it was climbed
================================================================================

  Recovery Mode on V5 Composable Stable Pools
      Swaps disabled, proportional exits still available, so LPs could leave. Recovery Mode exists
      only on V5 pools, and only within a pause window — pools deployed years earlier were outside it.

  Wrapper replacement
      Most affected Linear Pools held wrapped tokens whose implementations were upgradeable. Those
      implementations were replaced with versions that block swaps while still permitting direct
      unwrapping, which removed the exploitable path without trapping depositors.

  A published list and a withdrawal UI
      For pools that could not be paused and whose wrappers were not upgradeable, the only remedy was
      information and a one-click exit. Balancer published the affected pool list and urged LPs to
      withdraw; ~95% of them did, and the value at risk fell from ~$242M to ~$40M within 48 hours.

  It was not enough, and the record says so
      2023-08-27 — attacks in the wild: ~$0.9-1.0M from Balancer, ~$1.1M from Beethoven X (a fork),
      total ~$2.12M, against pools that mitigation had not reached.

================================================================================
3. The permanent fix — a redeployment, not a hunk
================================================================================

  Balancer's September 2023 write-up:

    "We also have a permanent fix for this vulnerability, which involves two steps:

     1. Redeployment of the Composable Stable Pool (V5) with the following fixes:
        - Complete enforcement of the 'invariant bounds,' such that any attempted manipulation of rates
          results in zero protocol fees: and no change to the overall rate
        - Simplification of the 'exempt yield fee' logic, to prevent even more obscure exploits that
          might arise from 'mixing' exempt and non-exempt tokens. In V5, there is a single exemption
          flag that applies to all tokens.

     2. Migration of affected pools to the new version
        - As part of the migration, gauges (and therefore incentives) for the affected pools were
          killed (per governance vote), or were scheduled for the next epoch
        - Replacement pools were deployed with 'donation-resistant' wrappers from BDG Labs
        - Some weighted pools with potentially manipulable rate providers were also migrated"

  In other words the fix was architectural: stop trusting a rate that can be moved outside a join or
  exit, and make the wrapper itself resistant to a direct donation. Linear Pools were not repaired;
  they were deprecated in favour of pools whose constituent rates cannot be pushed around for free.

================================================================================
4. What the code-level fix would have said
================================================================================

  Two rules, both one-line-shaped, both available before the incident:

    a division that can return zero must revert
      `_downscaleDown` is `divDown`; for a 6-decimal token any output under 1e12 wei becomes 0. In a
      swap, `amountOut == 0` while `amountIn > 0` is not a rounding nuisance, it is a transfer of value
      into the pool's own accounting. The guard belongs at the swap boundary:

          if (amountOut == 0) revert Errors.SWAP_ZERO_AMOUNT_OUT();

      which no honest swap ever hits, and which every dust-grinding exploit needs to pass through

    an initialisation branch must not be reachable on a live pool
      `if (bptSupply == 0) return _toNominal(…)` is correct only when the pool has never been used, and
      `bptSupply` here is a *derived* quantity (total supply minus the pool's own holding). Deriving
      "initialised" from a live balance is the bug: a storage flag, or a floor on virtual supply, keeps
      the initialisation path out of reach of an attacker who can drain the pool's BPT

  Neither rule is Balancer-specific. Both are the kind of thing that a fuzzer invariant expresses
  directly — "for every swap, value in > 0 implies value out > 0" and "the rate is never equal to the
  initialisation rate after initialisation" — which is why this case is worth keeping next to the
  circuit-soundness ones in this collection.

================================================================================
5. The sequel
================================================================================

  On 2025-11-03 the same arithmetic family returned: `_upscale` — `FixedPoint.mulDown(amount,
  scalingFactor)` — truncated balances that attackers had first pushed down in magnitude, and
  `$120M+` left Balancer V2 stable pools and forks across chains. The helper is the one quoted in
  src.md §1, with the comment that says the impact "is expected to be minimal". It was minimal per
  call. It was not minimal when called a thousand times in one transaction with inputs chosen to
  maximise `amount * scalingFactor mod 1e18`.

  Two years, a $1M bounty and a public post-mortem apart, the same line cost two orders of magnitude
  more. The lesson of the 2023 report was recorded as "rounding error in linear pools"; the lesson that
  would have prevented 2025 was "a fixed-point helper is a price oracle for whoever chooses the
  magnitude of its inputs".
