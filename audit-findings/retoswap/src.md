RetoSwap / Haveno — the code, verbatim

Provenance. haveno-dex/haveno, file core/src/main/java/haveno/core/trade/protocol/TradeProtocol.java.
RetoSwap runs the Haveno protocol as a fork; the vulnerable code is upstream Haveno's, shipped in
RetoSwap's 1.4.0-reto build (2026-05-18) and exploited two days later. The excerpts below are taken
from the patch that followed — pull request #2315, "core: refuse to update node address before
multisig created" — because the diff is the only place where both the before and after states of this
exact function are published side by side. §1-§2 are the removed lines, i.e. the code that was
running; §3 is what replaced it. Nothing is paraphrased.

  §1  how an ACK reaches the function, and what `sender` is
  §2  the resolution and the address rewrite — the vulnerability
  §3  the replacement: a key-verified peer, and a phase gate

================================================================================
§1  Dispatch — a NodeAddress, not a key
================================================================================

    @Override
    public void onDirectMessage(DecryptedMessageWithPubKey decryptedMessageWithPubKey, NodeAddress peer) {
        NetworkEnvelope networkEnvelope = decryptedMessageWithPubKey.getNetworkEnvelope();
        if (!isMyMessage(networkEnvelope)) {
            return;
        }
        …
        if (networkEnvelope instanceof TradeMessage) {
            onTradeMessage((TradeMessage) networkEnvelope, peer);
        } else if (networkEnvelope instanceof AckMessage) {
            onAckMessage((AckMessage) networkEnvelope, peer);
        }
    }

and on the mailbox path, the sender comes out of the stored message itself:

    } else if (mailboxMessage instanceof AckMessage) {
        AckMessage ackMessage = (AckMessage) mailboxMessage;
        onAckMessage(ackMessage, mailboxMessage.getSenderNodeAddress());
        …

`NodeAddress` is the .onion endpoint. It is chosen by whoever composed the message.

================================================================================
§2  onAckMessageAux — resolve by address, then overwrite the address
================================================================================

    private void onAckMessage(AckMessage ackMessage, NodeAddress sender) {
        boolean processOnTradeThread = !ackMessage.getSourceMsgClassName().equals(ChatMessage.class.getSimpleName()); // handle chat message acks off trade thread for responsiveness if the thread is busy
        if (processOnTradeThread) {
            ThreadUtils.execute(() -> onAckMessageAux(ackMessage, sender), trade.getId());
        } else {
            onAckMessageAux(ackMessage, sender);
        }
    }

    // TODO: this has grown in complexity over time and could use refactoring
    private void onAckMessageAux(AckMessage ackMessage, NodeAddress sender) {

        // ignore if trade is completely finished
        if (trade.isFinished()) return;

        // get trade peer
        TradePeer peer = trade.getTradePeer(sender);
        if (peer == null) peer = getTradePeer(ackMessage);
        if (peer == null) {
            if (ackMessage.isSuccess()) log.warn("Received AckMessage from unknown peer for {}, sender={}, trade={} {}, messageUid={}", ackMessage.getSourceMsgClassName(), sender, trade.getClass().getSimpleName(), trade.getId(), ackMessage.getSourceUid());
            else log.warn("Received AckMessage with error state from unknown peer for {}, sender={}, trade={} {}, messageUid={}, errorMessage={}", ackMessage.getSourceMsgClassName(), sender, trade.getClass().getSimpleName(), trade.getId(), ackMessage.getSourceUid(), ackMessage.getErrorMessage());
            return;
        }

        // update sender's node address
        if (!peer.getNodeAddress().equals(sender)) {
            log.info("Updating peer's node address from {} to {} using ACK message to {}", peer.getNodeAddress(), sender, ackMessage.getSourceMsgClassName());
            peer.setNodeAddress(sender);
        }

Three facts, in order of how much they matter:

  the peer is chosen by address        `trade.getTradePeer(sender)` and, on failure, `getTradePeer(ackMessage)`
                                       both match on the node address — a value carried in the message
  the address is then written through  `peer.setNodeAddress(sender)` mutates the record the client will
                                       use for every later message to that party
  the mutation is ungated              there is no test of the trade phase. It runs during key exchange,
                                       before `trade.isDepositRequested()` could possibly be true, i.e.
                                       before any money exists to protect

The class comment above the function — "this has grown in complexity over time and could use
refactoring" — is the whole story of how the line got there.

================================================================================
§3  The replacement
================================================================================

    private void onAckMessage(AckMessage ackMessage, TradePeer verifiedPeer, NodeAddress sender) {
        …

    private void onAckMessageAux(AckMessage ackMessage, TradePeer verifiedPeer, NodeAddress sender) {

        // ignore if trade is completely finished
        if (trade.isFinished()) return;

        // ignore if peer is not verified
        if (verifiedPeer == null) {
            if (ackMessage.isSuccess()) log.warn("Received AckMessage from unverified peer for {}, sender={}, trade={} {}, messageUid={}", ackMessage.getSourceMsgClassName(), sender, trade.getClass().getSimpleName(), trade.getId(), ackMessage.getSourceUid());
            else log.warn("Received AckMessage with error state from unverified peer for {}, sender={}, trade={} {}, messageUid={}, errorMessage={}", ackMessage.getSourceMsgClassName(), sender, trade.getClass().getSimpleName(), trade.getId(), ackMessage.getSourceUid(), ackMessage.getErrorMessage());
            return;
        }

        // update verified peer node address if changed
        if (sender != null && !sender.equals(verifiedPeer.getNodeAddress())) {

            // only allow updating node address from ACK messages after multisig created
            if (!trade.isDepositRequested()) {
                log.warn("Refusing to process AckMessage with updated node address from {} to {} for {} {} because deposits not requested yet, sourceMsg={}", verifiedPeer.getNodeAddress(), sender, trade.getClass().getSimpleName(), trade.getId(), ackMessage.getSourceUid());
                return;
            }
            log.info("Updating verified peer node address from {} to {} using ACK message to {} for {} {}", verifiedPeer.getNodeAddress(), sender, ackMessage.getSourceMsgClassName(), trade.getClass().getSimpleName(), trade.getId());
            try {
                trade.updateNodeAddress(verifiedPeer, sender);
            } catch (Throwable t) {
                log.warn("Failed to update peer node address from {} to {} for {} {}, sourceMsg={}, error={}", verifiedPeer.getNodeAddress(), sender, trade.getClass().getSimpleName(), trade.getId(), ackMessage.getSourceUid(), t.getMessage(), t);
                return;
            }
        }

`verifiedPeer` is now produced once, at ingress, from the decrypted message and its public key —
`trade.getVerifiedTradePeer(decryptedMessageWithPubKey)` — and passed down. The peer is a key that
was proven, and the address is only allowed to move once the trade has reached the deposit phase.
The full diff, including the SupportManager / DisputeManager / MediationManager / RefundManager
counterparts, is in fix.md.
