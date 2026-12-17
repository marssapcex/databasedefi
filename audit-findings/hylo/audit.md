Hylo — two exchange rates for the same token, and 9.86M hyUSD burned in twelve seconds

name  : Hylo (Solana: hyUSD stablecoin, hyloSOL LST, xSOL leverage token, Earn Pool) — folder hylo
date  : exploited 2026-12-11 22:16:29-22:16:41 UTC · paused 22:29 UTC · incident report 2026-12-12
impact: 9,863,670 hyUSD burned out of the Earn Pool (78% of it); attacker net ~$5.19M; hyUSD de-pegged to ~$0.67 and eHYUSD fell ~78%; protocol still paused
type  : stale epoch cache for LST collateral never reconciled against the live stake-pool rate — the same token is valued two ways inside one epoch window, and the gap is realised as an Earn Pool loss
src   : hylo-core 2.7.7 (crates.io) — src/lst/total_sol_cache.rs, src/lst/stake_pool.rs, src/exchange_context/lst.rs — src.md §1-3
        PoC: poc.md (harness driving the real crate) · no patch: see Fix
        audit finding ACC-I1 (Accretion, July 2026) raised this class and was downgraded to Informational

## The design, and the two rulers

Hylo is a CDP-style protocol: SOL and liquid staking tokens (hyloSOL and other SPL stake-pool LSTs) back the
hyUSD stablecoin and the leveraged token xSOL. An Earn Pool holds staked hyUSD and absorbs the protocol's
rebalancing PnL: profitable rebalances mint hyUSD into the pool, subsidised ones burn it. That is the mechanism
that turned an arbitrage into a hole.

hyloSOL has an exchange rate — SOL per token — and Hylo used two sources for it:

- the live rate, `SplStakePool::true_price()` = `total_lamports / pool_token_supply`, read straight from the
  SPL stake pool account on every instruction (src.md §2);
- the stored rate, a per-epoch cache. `TotalSolCache::set` runs only in the price-update instruction at epoch
  start; `get_validated` returns it as long as `current_epoch == current_update_epoch`, which is a two-day
  window on Solana (src.md §1).

`LstExchangeContext::load` takes the collateral base from that cache (`total_sol_cache.get_validated(...)`) and
then every valuation (`projected_mint_state`, `projected_redeem_state`, `token_conversion`) takes the live
`&LstSolPrice` as a separate argument (src.md §3). Nothing compares them. One instruction, two numbers for the
same token.

Anybody can move the live number: the stake pool's rate is just its lamport balance divided by its token
supply, and a transfer into the pool changes the numerator without minting anything. That is the lever.

## Twelve seconds

At 22:16:29 UTC on 2026-12-11 a wallet funded hours earlier with ~$875,000 bridged from Ethereum began a
sequence of 11 flash-loan transactions, completing at 22:16:41 — twelve seconds. Each round:

1. borrow ~322,000 SOL (~$18M) from Kamino and Solend, repaid inside the same transaction;
2. push 25,000 SOL into the hyloSOL stake pool as a gift — no hyloSOL issued, so each existing hyloSOL is
   suddenly worth more: the live rate jumped 1.0895 → 1.2309, about +13%, inside one block, while the stored
   rate stayed at the pre-donation figure;
3. sell hyloSOL to Hylo at the inflated live rate, take USDC and other backing out;
4. buy hyloSOL back through xSOL at the stale stored rate;
5. repay the flash loan, keep the difference, repeat.

Hylo booked what it received at the lower stored rate and charged the difference to the Earn Pool as a
rebalancing loss, burning hyUSD to cover it. One round paid out ~9.16M USDC for 131,106 hyloSOL and destroyed
~1.05M hyUSD; eleven rounds destroyed 9,863,670 hyUSD. The pause landed at 22:29 UTC, thirteen minutes later.

The attacker's on-chain parting message was "gg no re see you on x.com". Proceeds went out through 36 Solana →
Ethereum bridge transfers to a single address; part was later swapped into USDS and deposited into Sky's sUSDS.

## Who paid

Earn Pool depositors, i.e. eHYUSD holders — a pro-rata claim on the pool that just shrank 78%. hyUSD lost its
peg (down to ~$0.58-0.67 depending on the moment) and eHYUSD was quoted around $0.34. Hylo's own split of the
$9.86M: $5.19M to the attacker, $2.68M retained by the protocol as fees charged on the attack's own trades,
$1.61M of added value that accrued to hyloSOL holders, ~$0.38M to execution costs and price impact. The
cbBTC, HYPE, ZEC and ONyc vaults, which price through Pyth rather than the LST rate, were unaffected.

## The audit that said so

Accretion's July 2026 audit of Hylo V2 contained finding ACC-I1, "Same-Epoch Stale LST Prices Can Misprice LST
Swaps and Leak Vault Value": stored token prices can go stale within an epoch and an attacker can use the
window to drain value. It was rated Low, then downgraded to Informational after Hylo acknowledged it without
changing code, arguing the intra-epoch differential was small. Accretion's public statement on 2026-12-13 was
that it had assessed the risk by the drift that occurs naturally within an epoch, had not considered that
someone could push the live rate deliberately, and that "our assessment was wrong".

That is the whole failure in one line: the finding was correct, the severity reasoning assumed the live rate
could not be moved, and the live rate was a lamport balance.

## Fix

No patch is public; the protocol is paused pending one. The properties a fix must hold are visible in the code:

- reconcile the two rates. Before any valuation, require that the cached total and the live stake-pool rate
  agree within a tight bound (or derive the collateral base from the live pool and keep the cache only as a
  sanity reference). `get_validated` currently validates an epoch, which is not a price check;
- make a donation expensive or visible. A transfer that changes the pool's rate without minting should not
  silently revalue every position in the system; per-epoch rate-change caps, or pricing LSTs at the minimum of
  cached and live rate, remove the free lever;
- never let one transaction's mint and redeem be priced off different sources — the PoC's control (b) shows the
  divergence alone is worth the gap;
- treat low-severity oracle findings as live until disproven by an adversarial test: the auditor wrote the
  attack down in the report title.

## Timeline (UTC)

    2026-12-11 ~18:00  attacker deploys a Solana program and bridges ~$875,000 from Ethereum
    2026-12-11 22:16:29  first of 11 flash-loan transactions; 25,000 SOL donated to the stake pool
    2026-12-11 22:16:41  last transaction; Earn Pool down 9,863,670 hyUSD (78%)
    2026-12-11 22:29  emergency pause, 13 minutes after the first transaction
    2026-12-12       preliminary incident report: two exchange rates, 13% divergence, 11 flash loans
    2026-12-12 03:22  on-chain white-hat message to the attacker's wallet
    2026-12-13       Accretion publishes its ACC-I1 history; xBTC/xHYPE/xZEC/xONYC to be unpaused one at a
                     time, xSOL and eHYUSD stay paused until a holder plan is approved
