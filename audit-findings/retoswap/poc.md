RetoSwap — the attack, step by step

No PoC file exists and there is nothing on a public chain to point at: the entire attack is a
sequence of encrypted P2P messages over Tor, so the "transaction" is a message flow. The sequence
below is reconstructed from `onAckMessageAux` (src.md §2) and from the two published explanations —
Haveno lead developer woodser's description, which RetoSwap quoted, and BlockSec's write-up.

The pieces

    the protocol  Haveno, a Bisq fork: 2-of-3 multisig per trade
    the keys      maker, taker, arbitrator — any two can spend
    the identity  a peer is a NodeAddress (.onion). There is no key-to-address binding in the
                  code path that decides where the next key request goes
    the window    phase one — keys are being collected, before any deposit exists
    the gain      the third key, obtained before the victim's money moves

Step 1 — take a trade

    The attacker joins an existing offer as the counterparty, so a TradeProtocol instance exists on
    the victim's client with a TradePeer record for the attacker and one for the arbitrator. The
    client now starts the key exchange that will produce the multisig address.

Step 2 — send the ACK nobody asked for

    An ACK message for the trade, out of order, arriving earlier than the protocol expects,
    impersonating the arbitrator, with the attacker's own .onion address as the sender.

    The message is a real Haveno message: it decrypts, it parses, it is well formed. The question
    the client fails to ask is whose key signed it — because in onAckMessageAux the peer is not
    resolved from the signature. It is resolved from the address:

        TradePeer peer = trade.getTradePeer(sender);
        if (peer == null) peer = getTradePeer(ackMessage);

    and then the address field is adopted as authoritative:

        if (!peer.getNodeAddress().equals(sender)) {
            peer.setNodeAddress(sender);
        }

Step 3 — the arbitrator record now points at the attacker

    Whatever the client believed about the arbitrator's location, that field is now the attacker's
    node. Nothing checks that the trade has reached a phase in which an address change is plausible,
    and nothing checks that the sender's key is the arbitrator's key.

Step 4 — collect the keys

    Multisig creation is a three-key request round. The victim contributes its own key, receives the
    attacker's key as counterparty, and requests the third key from "the arbitrator" — which now
    goes to the attacker's second node, which answers with a key the attacker controls.

    The attacker is now two of three, with a wallet address the victim computed and trusts.

Step 5 — wait for the deposit

    The victim sees a valid multisig address and deposits its XMR into it.

Step 6 — sweep

    The attacker signs with the two keys it holds (counterparty + "arbitrator") and spends the entire
    balance to its own wallet. The spend is a legitimate 2-of-3 Monero transaction; the protocol, and
    the network, have no way to know the third key was never independent.

Why the losses were only in crypto-to-crypto offers

    The compromised object is the escrowed multisig wallet. Trades whose crypto leg is settled through
    a payment account — fiat — never put funds in that wallet, so there was nothing to sweep. The
    reported 7,000 XMR came from the large crypto-to-crypto offers, which are exactly the trades whose
    escrow is worth attacking.

What the incident is, in one sentence

    Identity was a string the message supplied about itself, and the client stored it in the variable
    that decides which node receives a key request — so an unauthenticated claim became a signing
    position in a 2-of-3 wallet.

The two lines that would have stopped it

    TradePeer verifiedPeer = trade.getVerifiedTradePeer(decryptedMessageWithPubKey); // key, not address
    if (!trade.isDepositRequested()) return;                                        // not before the wallet exists

Both are in the fix (fix.md). Neither requires touching Monero, Tor, or the multisig wallet itself.
