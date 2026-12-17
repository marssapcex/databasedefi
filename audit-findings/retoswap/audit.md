RetoSwap — an arbitrator who was whoever the last message said he was

name  : RetoSwap (Monero P2P exchange on the Haveno protocol) — folder retoswap
date  : 2026-05-20, 02:31 UTC (exploit reported by Haveno's lead developer), 02:33 UTC (trading halted); fix PR 03:43 UTC same day; a second suspension followed on 2026-06-16/17
impact: ~7,000 XMR (~$2,700,000) drained from large crypto-to-crypto trades; fiat trades unaffected; funds are Monero, so they are effectively unrecoverable
type  : identity binding — an ACK message was matched to a trade peer by the node address written inside the message, and that address was then written into the peer record, so a message the attacker signed became an instruction to talk to the attacker instead of the arbitrator
src   : haveno-dex/haveno — core/src/main/java/haveno/core/trade/protocol/TradeProtocol.java, onAckMessageAux(...) — src.md §1-2
        fix: pull request #2315, "core: refuse to update node address before multisig created" (2026-05-20) — fix.md
        PoC: none. The attack ran over Tor on off-chain messages; there is no transaction to point at. poc.md reconstructs the sequence from the code and the two published explanations.

## The escrow that was supposed to remove trust

Haveno is a fork of Bisq, and RetoSwap is a fork of Haveno: a peer-to-peer exchange where the two
sides meet over Tor, identified by .onion addresses, with no server in the middle. Every trade locks
funds in a **2-of-3 multisig** on Monero, with keys held by the maker, the taker and an **arbitrator**
— an independent node the protocol selects, whose only job is to be the third key and to rule on
disputes. Two of the three keys can move the money.

That design has a property worth stating before the bug: the wallet's safety depends on the third
key belonging to someone neutral. And the only thing identifying that someone, in the client's memory,
is a `NodeAddress` — an .onion string. There is no on-chain registry, no chain of certificates; a
peer is a message and an address.

Haveno's protocol runs the trade in phases. In phase one the three parties exchange messages and
public keys and build the multisig address. Only in phase two do the traders deposit. So during phase
one, the *only* thing standing between a trader and a compromised wallet is that the address the
client will send its key request to is the real arbitrator's.

## The eight lines

In `TradeProtocol.onAckMessageAux`, an ACK arriving for a trade was handled like this (src.md §2,
quoted verbatim):

    // get trade peer
    TradePeer peer = trade.getTradePeer(sender);
    if (peer == null) peer = getTradePeer(ackMessage);
    if (peer == null) { …log and return… }

    // update sender's node address
    if (!peer.getNodeAddress().equals(sender)) {
        log.info("Updating peer's node address from {} to {} using ACK message to {}", peer.getNodeAddress(), sender, ackMessage.getSourceMsgClassName());
        peer.setNodeAddress(sender);
    }

Two things are being conflated. `sender` is a `NodeAddress` — an assertion carried in the message.
`peer` is the object the client will use the next time it needs that party's key. The code resolves
the peer by address, and then, if the address has changed, *rewrites the peer's address to the
address that sent the message*. Whoever sends a message can therefore become whoever the message
claims to be, for the purposes of where the client talks next.

Nothing here checks that the message was signed by the key the peer is supposed to have. The message
is encrypted and authenticated to *some* Haveno key — the attacker's own — but the step that turns
"a message arrived" into "this is the arbitrator" is a string comparison against a field the message
itself supplied. The published accounts differ slightly on which validation failed (RetoSwap's lead
developer describes a forged, out-of-order ACK accepted while the trade was still being set up;
BlockSec's write-up puts it as messages validated as well-formed but not bound to a known public key
before the address update was applied). The code makes both readings true in the same place: the
update is address-driven, and it is not gated on the trade having reached the phase where a real
address change could legitimately happen.

## What that permitted, in order

**Take the trade.** The attacker joins as the seller. Phase one begins; keys are being collected.

**Send the ACK before anyone expects one.** An ACK for the arbitrator's message — out of order, in
the window where the client is still assembling peers — carrying the attacker's own .onion address as
`sender`.

**The client adopts it.** The peer object for the arbitrator now points at the attacker's node.

**Collect the third key.** The victim builds the multisig address by taking its own key, the
attacker's key (as counterparty) and the arbitrator's key — but the key request for the arbitrator
goes to the spoofed address, which is the attacker's second node. The attacker now holds two of the
three keys, and the victim holds one.

**Wait for the deposit, then sign.** The victim deposits XMR into a wallet it believes is 2-of-3 with
a neutral third party. The attacker signs with its two keys and sweeps it. To the protocol this is a
valid 2-of-3 spend, indistinguishable from a legitimate payout.

The whole attack is a message, and the loss is the size of the trades in flight: about 7,000 XMR
across the large crypto-to-crypto offers. Fiat legs were unaffected because those trades settle
through payment accounts, not escrowed crypto.

## Where the responsibility sits

RetoSwap was explicit that its own infrastructure was not breached: the flaw is in the open-source
Haveno protocol it inherited, and upstream's lead developer reported it. That is accurate — and it is
also the case's real lesson. A fork inherits its upstream's protocol logic, including the parts of
its security model nobody has looked at in years. Bisq removed the arbitrator from the multisig in
1.2.0 in 2019, after concluding that the role was too dangerous to keep; Haveno brought it back. The
2020 Bisq incident and this one are the same shape: the third key is a single point of compromise,
and everything that identifies it is off-chain.

The fix (fix.md) does two things, both worth naming separately:

    bind the message to a key    resolve the peer from the decrypted message's public key
                                 (`trade.getVerifiedTradePeer(decryptedMessageWithPubKey)`) instead of
                                 from the address string the message carried
    make the phase matter        refuse to apply an address update unless `trade.isDepositRequested()`

Either one alone breaks the attack. Together they say what the protocol always meant: an identity is
a key, not an address, and it does not change because a message says so — least of all before there
is any money in the wallet.

## One month, twice

Trading was halted again on 2026-06-16/17 for a separate weakness in dispute resolution, with losses
still being assessed at the time of writing, and the same emergency response (raise the minimum
client version, ban the addresses, tell users to back up wallet files). Two suspensions in four weeks
in one protocol is a statement about the maturity of the fork, not about the attacker's skill.

The reason this case is worth keeping is its shape, not its drama: no key was stolen, no signature
was forged, no hash was broken. A message was believed about who sent it, and the belief was stored
in the variable that decides where the next key request goes.
