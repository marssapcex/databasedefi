Nomic — nBTC minted on Osmosis with nothing behind it: an unchecked IBC sender and an escrow that paid itself

name  : Nomic (nBTC bridge, Cosmos) — folder nomic
date  : exploited 2026-06-25 · discovered 2026-09-07 (74 days later, when Nomic's chain halted) · Osmosis freeze 2026-09-07 · disclosed 2026-09-09
impact: 40.650602 nBTC created on Osmosis with no bitcoin backing, of which 39.839746 sat inside Alloyed BTC as collateral (~$3.15M, 36% of the alloy); ~$1M left the system before anyone noticed; nothing stolen from Nomic's own reserve
type  : missing authorization (signer is never compared with the IBC packet sender) chained with aliased escrow accounting (debit and credit land on the same balance)
src   : https://github.com/nomic-io/nomic @ develop (3dccaf5d63) — src/app.rs ibc_deliver, src.md §1
        https://github.com/nomic-io/orga @ 3b3d25ade40d81cb64f19335535e3a47bb47778f — src/ibc/mod.rs deliver vs raw_transfer, src.md §2; src/ibc/transfer.rs escrow_coins_execute, src.md §3-4
        no fix commit exists upstream — see "Fix" below
        PoC/evidence: poc.md · disclosure: Osmosis public statement 2026-09-09 and governance proposal 1044

## What Nomic is, and the invariant that broke

Nomic issues nBTC, an IBC-transferable claim on bitcoin held in a validator-controlled multisig. Move nBTC to
another Cosmos chain and the transfer is escrowed on Nomic; move it back and the escrow releases it. On the
receiving side, an ICS-20 packet of denom usat is honoured by minting a voucher — which is only safe if the
sending chain actually locked the corresponding value in escrow. "nBTC is always backed exactly 1:1 by BTC
held in the decentralized custody reserves" is the protocol's own claim, and the escrow accounting on Nomic is
the entire enforcement of it.

## Bug A — the signer of an IBC message is never compared with its sender

Nomic exposes a public call to deliver raw IBC messages (src.md §1):

    #[call]
    pub fn ibc_deliver(&mut self, messages: RawIbcTx) -> Result<()> {
        self.deduct_nbtc_fee(IBC_FEE_USATS.into())?;
        let incoming_transfers = self.ibc.deliver(messages)?;

`deduct_nbtc_fee` charges the fee payer and `Ibc::deliver` dispatches each message. Look at the crate that
does the dispatch (src.md §2): the authorization rule exists, but only in `raw_transfer`, not in `deliver`:

    pub fn raw_transfer(&mut self, message: TransferMessage) -> crate::Result<()> {
        let sender_addr: Address = message.packet_data.sender.clone().try_into()?;
        if self.signer()? != sender_addr {
            return Err(crate::Error::Ibc("Transfers must be signed by the sender".into()));
        }
        self.deliver_message(IbcMessage::Ics20(message))?;

`deliver`, the path nomic's exported call uses, goes straight to `deliver_message` →
`send_transfer(&mut self.ctx, transfer_module, msg)`. No signer check, no restriction that the packet's sender
belongs to the caller. Anyone can submit a genuine, correctly formed MsgTransfer *as any account*, including
the channel escrow account. The check that would have stopped the whole incident is eight lines away, in the
function nobody called.

## Bug B — the escrow can be the sender, and the two writes alias

`send_transfer` moves value according to the packet. On the source side that is `escrow_coins_execute`
(src.md §3):

    fn escrow_coins_execute(&mut self, from_account, port_id, channel_id, coin, _memo) -> ... {
        let escrow_address = self.get_escrow_account(port_id, channel_id)?;
        let mut denom_balances = self.accounts.entry(denom)?.or_default()?;
        let amount: Amount = coin.amount.try_into()?;
        let mut from_balance = denom_balances.entry(*from_account)?.or_default()?;
        *from_balance = (*from_balance - amount).result()?;
        let mut escrow_balance = denom_balances.entry(escrow_address)?.or_default()?;
        *escrow_balance = (*escrow_balance + amount).result()?;

Two independent mutable handles are taken on the same balance map, and nothing requires `from_account` and
`escrow_address` to be different accounts. When they are the same account — which Bug A lets any caller
arrange — the debit and the credit operate on one entry: the value leaves and comes back, `result()` never
underflows because the balance was enough for the debit, and the packet is committed anyway. There is no
invariant "the escrow gained X" anywhere, and `escrow_coins_validate` (src.md §4) is a bare `Ok(())`, which is
exactly where `from_account != escrow_address` belonged. ICS-20 assumes the escrow is a distinct module-owned
counterparty; make it the sender and escrow stops being a transfer of custody and becomes a formality.

## Attack, step by step

1. Recon. The escrow balance on the nBTC channel is public: 1.659208 BTC. Nothing else about the chain needs
   privileged information.
2. One transaction, 25 messages. Build a single Nomic transaction carrying 25 identical MsgTransfer messages,
   each `1.626024` BTC (98% of the escrow balance) from the channel escrow account to an Osmosis address,
   with a memo equal to the destination, on the fee-exempt path. Sign it with any account that can pay the
   fee — `ibc_deliver` never compares the signer with `messages[].packet_data.sender` (Bug A).
3. The escrow pays itself, 25 times. Each message runs `escrow_coins_execute` with from_account ==
   escrow_address: debits and credits alias, the balance is unchanged after each message, so the same 1.626024
   can be "moved" 25 times (Bug B). All 25 packets are emitted, sequences 9286-9310.
4. Osmosis mints. The packets are relayed over channel-6897 in six relayer transactions and land in Osmosis
   block 64910685, 4.4 seconds of chain time later. Every packet is a valid ICS-20 receive of denom usat, so
   Osmosis mints 25 x 1.626024 = 40.650602 nBTC to osmo1wq76r2mhqsa9yaygghuwyq4wy6dcsgf8vtzltn. IBC was
   not bypassed and no proof was forged; Osmosis verified a state transition that Nomic's own rules had
   declared valid.
5. Convert. Pool 1868 (the allBTC transmuter) exchanges nBTC 1:1 for WBTC.eth.axl with no slippage, so the
   counterfeit becomes indistinguishable from real bridged BTC: 1.0 and 7.0 nBTC swaps at 21:59 and 22:02,
   10.0 more at 22:12, 8.0 WBTC.eth.axl out through Axelar GMP to Squid Router on Ethereum 22:11, USDC out to
   Noble at 23:24, 6.16 more WBTC on 06-28, and finally 22.65060847 nBTC into allBTC on 07-17.
6. Launder. The Ethereum beneficiary 0x8f36fd9f…d2b5 receives 671.75 ETH across the Axelar and CCTP routes and
   sends 671.10 ETH to Tornado Cash in 34 deposits over two sittings.
7. Stay quiet. The remaining 22.65 allBTC never moves again. Because amounts and asset types are opaque to
   observers, nothing on Osmosis looks wrong: the pool's collateral is 39.84 BTC of a token whose backing
   nobody was reconciling. It is only caught 74 days later, when Nomic halts for an unrelated reason and
   Osmosis checks the reserve.

## Why it took 74 days

Nomic's chain stopped at 07:02 UTC on 2026-09-07 because a building checkpoint could not cover its own outputs
and miner fees — an accounting failure tracked in nomic-io/nomic PR #340, unrelated to this exploit. The halt
forced Osmosis to reconcile: 0.746 BTC of reserve against 40.650602 nBTC in circulation. Nomic's X account had
not posted since 2024 and its repository had not been committed to since November 2024, so there was no
operator to notice, no monitoring alert to fire, and no maintainer to warn partners. The static 35% cap on
nBTC's share of the alloy is what kept 56.9% of the loss on-chain and freezable; on 07-17 the attacker
over-filled past the cap and locked their own exit without realising it.

## Fix

There is no public fix. Nomic's default branch still contains the vulnerable `ibc_deliver` (src.md §1-4 are
the current code, checked 2026-12-17); the emergency v31.1.0 release of 2026-09-07 was an Osmosis validator
upgrade that froze the attacker's position, not a Nomic patch, and the upstream repository has no commit
addressing the authorization gap. What should change is unambiguous:

- in `ibc_deliver`, reject any message whose `packet_data.sender` is not the signer, i.e. route through the
  `raw_transfer` check rather than around it;
- in `escrow_coins_execute` and its validate hook, require `from_account != escrow_address`, credit the escrow
  through a single handle, and assert the escrow delta equals the packet amount;
- treat the escrow as a module account that no external message can name as a sender, and emit an event for
  every escrow movement so a self-transfer is visible.

## Lessons

- The dangerous call is the one that skips the check. A codebase where the authorization lives in one entry
  point and not in the function it delegates to is not "half protected" — the unprotected path is the product.
- Accounting invariants beat balance arithmetic. Debit-then-credit with aliasing is silent; "escrow increased
  by exactly the amount the packet claims" is not.
- Bridges age into liabilities. An unmaintained chain carrying $5B of other people's collateral had no one to
  patch it, and its downstream partners had no reconciliation job that would have caught a 36% hole in a day
  rather than in 74.

## Timeline

    2026-06-25 21:50:03  Nomic tx BEE54496…E028 emits 25 MsgTransfer packets of 1.626024 BTC each
    2026-06-25 21:50:08  Osmosis block 64910685 credits 40.650602 nBTC; conversion starts 9 minutes later
    2026-06-25 → 06-28   ~671 ETH routed to the Ethereum beneficiary and into Tornado Cash
    2026-07-17           the last 22.65 nBTC is converted to allBTC and stops moving
    2026-09-07 07:02     Nomic halts (checkpoint accounting, unrelated); backing check exposes the hole
    2026-09-07 21:55     Osmosis v31.1.0 freezes 22.650608 allBTC; minting and Nomic flows paused
    2026-09-09           Osmosis discloses; recovery proposal posted 2026-09-10 (63.97% backing)
    2026-09-20           Proposal 1044 passes (89.63% yes); 2026-10-27/28 the frozen shares and 17.19 BTC of
                         community funds retire the 39.84 nBTC and allBTC returns to 1:1 backing
