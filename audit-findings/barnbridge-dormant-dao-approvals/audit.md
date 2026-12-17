BarnBridge — two days of governance, twelve minutes of `transferFrom`

name  : BarnBridge (Ethereum), governance proposal **#14** then **#15**; target the SMART Yield `CompoundProvider`
        0xdaa037f99d168b552c0c61b7fb64cf7819d78310 and ten more providers
date  : 2026-07-15 02:35:11 UTC proposal #14 executed (block 25,535,097); drain tx 0xd191fead…895afb at 02:39:47 UTC;
        ~415 ETH out by 02:52:35 UTC. Proposal #15 executed 2026-07-16 09:28:58 UTC
impact: **$776,600 USDC** reported by BlockSec; **$774,943 across 51 wallets** counted from the receipt by blockful;
        **$776,575 from 92 approvals** in one press account. Adding proposal #15 (which reassigned ten more providers covering
        USDC/DAI/USDT/GUSD/RAI) one source puts the two together at **~$860,686**. Cost of capture: **~$600** (0.335 ETH →
        ~32,795 BOND, $596–598; commonly quoted as $625). A wider count of both attacker-linked wallets puts the whole
        purchase at **$2,243 for 100,633 BOND**.
type  : **economic/governance attack on a protocol that had been dead for three years.** No bug in SmartYield, no bug in
        CompoundProvider, no key compromise, no flash loan. The DAO still held the right to name the Provider's `controller`;
        the token that voted on that right had no buyers left; and roughly fifty wallets still had unlimited USDC approval
        pointing at a contract that answered to nobody
src   : `BarnBridge/BarnBridge-SmartYieldBonds` (archived, last push 2022-09-10), `contracts/providers/CompoundProvider.sol`
        `setController` (`onlyControllerOrDao`), `_takeUnderlying` (`onlySmartYieldOrController`, `safeTransferFrom(from_, …)`),
        `transferFees` (**no access modifier** — callable by anyone, sweeps the whole balance to
        `CompoundController(controller).feesOwner()`)
        `BarnBridge/BarnBridge-DAO`, `contracts/Governance.sol` — `_getCreationThreshold()` returns `barn.bondStaked()/100`
        and `_getQuorum()` returns `barn.bondStakedAtTs(snapshot) * minQuorum / 100`, i.e. **both thresholds are a percentage
        of what is currently staked**, so they shrink as the protocol dies (src.md §1-§2)
        no patch, and no patch is possible: the protocol has no team, no treasury and no maintenance since the 2023 SEC
        settlement (fix.md)
        PoC: no attacker tooling published. The two proposals, the settings they carried, and the 52 `Transfer` events in one
        receipt are public and were reconstructed by BlockSec, blockful and Certora's Martin Marchev. poc.md §1-§6 reproduces
        the arithmetic and §7 gives the fork-and-RPC recon procedure this class of attack is *found* with

## Verdict: the approval outlived the company

This is the same family as Neutron (in this corpus) and TOP (next folder), with a detail that makes it nastier than either:
**the attacker did not need to write any code that steals anything.** `CompoundProvider.transferFees()` has no access control
at all — literally `external override`, anyone may call it — and it sends the Provider's entire underlying balance to
`CompoundController(controller).feesOwner()`. In a healthy deployment that is harmless, because `controller` is the honest
controller and `feesOwner()` is the fee recipient. Point `controller` at a contract you wrote, and the *existing, unmodified*
`transferFees()` becomes the exfiltration primitive. The only thing the attacker's own contract had to do was answer
`feesOwner()` with an address he owns.

And the pulling itself is not clever either: `_takeUnderlying(from_, amount)` is `safeTransferFrom(from_, address(this), amount)`
on USDC. `from_` is arbitrary. The provider asks USDC "may I move this much from this wallet?" and USDC says yes, because in
2021 that wallet clicked approve on BarnBridge, and in 2026 nobody had revoked it.

So the exploit is two lines of Solidity wrapped around a three-year-old `approve`, reachable through a governance role that
nobody was watching because the protocol was dead.

## The economics: what a dead DAO's vote actually costs

    BOND total supply                      10,000,000
    BOND staked in the Barn at the time    ~213,848   (2.14%)   — the entire electorate
    staked at the proposal's snapshot      ~146,010                (blockful's reconstruction)
    quorum required (40% of staked)         58,404.32
    votes FOR #14                           63,824.17  — **zero against**
    attacker's locked BOND                  32,000     → ~43% of voting power (BlockSec)
    price paid                              0.335 ETH  ≈ $596-598  (~$625 with gas)

Two things had to be true for $600 to be enough, and both were:

1. **Quorum was a percentage of stake, not of supply.** `_getQuorum()` is `barn.bondStakedAtTs(snapshot) * minQuorum / 100`.
   Every holder who unstaked lowered the bar for everyone else. By July 2026 the bar was 58,404 BOND — about $1,100 at the
   price the attacker paid. The creation threshold is the same disease: `_getCreationThreshold()` is `bondStaked()/100`, so
   *submitting* a proposal also got cheaper as the protocol died. A dying DAO does not just lose its guardians; it lowers its
   own fence.
2. **There was nothing to vote against it.** Proposal #14 passed with zero NO votes and zero discussion. The three-day
   voting window was not a defence, it was three days of nobody looking. The 2-day warm-up + 2-day queue likewise: four days
   of the proposal sitting in public, titled as a routine proxy upgrade, and the "community" that would have read it had
   dispersed in 2023.

The attacker also gave himself a second bite: **#15 executed the next morning** and reassigned **ten** more providers
covering USDC, DAI, USDT, GUSD and RAI. That is the same payload with more actions — the attacker had learned that the
governance channel was simply open, and used it again within 24 hours.

## What actually stopped it (nothing did, but the race is instructive)

`Revoke.cash` and `Blockaid` flagged proposals #14/#15 the same day and shipped an approval checker; affected users who
revoked in time kept their money. After the drain, other BOND holders launched a **counter-governance campaign**: someone
poured fresh BOND into the Barn, total stake nearly doubled from ~213,848 to ~363,849, and the "rescue" pair accumulated
249,854 voting power against the attacker's 197,792. A 52,000-BOND margin — about $1,000 — is all that separated the
protocol from a third proposal. Governance on an abandoned protocol is not a dead letter; it is an unguarded door with a
price tag on it.

## Honest assessment

**The most transferable finding in this folder is not the DAO, it is `transferFees()`.** An unauthenticated function that
sweeps a contract's full balance to an address supplied by another contract is a loaded gun; it is safe only while the
pointer is honest. Every "upgradeable provider" pattern with a mutable `controller`/`feesOwner` pair has this shape, and
the security of the whole thing reduces to who can call `setController`. In BarnBridge that answer was "the DAO" — and the
DAO was for sale at $600 because it had been abandoned, which is the *normal* end state of every protocol that shuts down.

**"Approvals are forever" is usually framed as user hygiene. Here it is a protocol liability.** ~50 wallets (51 counted in
the receipt, 92 in another account) had unlimited USDC approval to a contract with no maintainer, no monitoring and a live
admin channel. Nothing about that is unusual — it is the default state of every deprecated DeFi contract on Ethereum, and
the victims did nothing wrong beyond using a product that worked. The correct owner of this risk is the protocol's
shutdown procedure, not the user's memory.

**Numbers genuinely disagree, and the disagreement is itself the lesson.** $774,943 / $776,575 / $776,600 for what is
probably the same event; 50 / 51 / 92 wallets; $600 / $625 / $2,243 for the capture; and whether the total is $776K or
$860K depends on whether you count proposal #15. In a protocol with no team and no post-mortem, **nobody is the authority
on the loss figure** — the chain is, and the chain says 51 victims and one outgoing transfer in that transaction.
