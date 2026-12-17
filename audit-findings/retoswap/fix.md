RetoSwap / Haveno — the patch, verbatim

================================================================================
Pull request
================================================================================

  repository  haveno-dex/haveno
  pull request #2315
  title       core: refuse to update node address before multisig created
  opened      2026-05-20 03:43 UTC, by woodser (Haveno lead developer)
  head        f278e00b51e522ab6c26b95af0b6bc307b941a2b
  files       TradeProtocol.java, TradeManager.java, Trade.java-related call sites, SupportManager,
              DisputeManager, MediationManager, RefundManager, ArbitratorProtocol, BuyerProtocol,
              SellerProtocol, and the trade messages that carried their own PubKeyRing

  The PR is larger than the two lines that block this exploit, because the fix replaces
  address-based peer resolution with key-based resolution throughout the support/dispute paths. The
  security-relevant hunks are quoted below; the rest is consistency work for the same change.

================================================================================
The core hunk — TradeProtocol.onAckMessageAux
================================================================================

-        // get trade peer
-        TradePeer peer = trade.getTradePeer(sender);
-        if (peer == null) peer = getTradePeer(ackMessage);
-        if (peer == null) {
+        // ignore if peer is not verified
+        if (verifiedPeer == null) {

-        // update sender's node address
-        if (!peer.getNodeAddress().equals(sender)) {
-            log.info("Updating peer's node address from {} to {} using ACK message to {}", peer.getNodeAddress(), sender, ackMessage.getSourceMsgClassName());
-            peer.setNodeAddress(sender);
+        // update verified peer node address if changed
+        if (sender != null && !sender.equals(verifiedPeer.getNodeAddress())) {
+
+            // only allow updating node address from ACK messages after multisig created
+            if (!trade.isDepositRequested()) {
+                log.warn("Refusing to process AckMessage with updated node address from {} to {} for {} {} because deposits not requested yet, sourceMsg={}", verifiedPeer.getNodeAddress(), sender, trade.getClass().getSimpleName(), trade.getId(), ackMessage.getSourceUid());
+                return;
+            }
+            log.info("Updating verified peer node address from {} to {} using ACK message to {} for {} {}", verifiedPeer.getNodeAddress(), sender, ackMessage.getSourceMsgClassName(), trade.getClass().getSimpleName(), trade.getId());
+            try {
+                trade.updateNodeAddress(verifiedPeer, sender);
+            } catch (Throwable t) {
+                log.warn("Failed to update peer node address from {} to {} for {} {}, sourceMsg={}, error={}", verifiedPeer.getNodeAddress(), sender, trade.getClass().getSimpleName(), trade.getId(), ackMessage.getSourceUid(), t.getMessage(), t);
+                return;
+            }
         }

with the peer now taken from the decrypted message rather than from the address it carried:

+        TradePeer verifiedPeer = trade.getVerifiedTradePeer(decryptedMessageWithPubKey);
         if (networkEnvelope instanceof TradeMessage) {
-            onTradeMessage((TradeMessage) networkEnvelope, peer);
+
+            // update verified peer node address if changed
+            if (verifiedPeer != null && sender != null && !sender.equals(verifiedPeer.getNodeAddress())) {
+                log.info("Updating verified peer node address from {} to {} based on direct message of type {}", verifiedPeer.getNodeAddress(), sender, networkEnvelope.getClass().getSimpleName());
+                try {
+                    trade.updateNodeAddress(verifiedPeer, sender);
+                } catch (Throwable t) {
+                    log.warn("Failed to update verified peer node address for {} {} with sender {} based on direct message of type {}. Error: {}", trade.getClass().getSimpleName(), trade.getId(), sender, networkEnvelope.getClass().getSimpleName(), t.getMessage(), t);
+                    return;
+                }
+            }
+
+            onTradeMessage((TradeMessage) networkEnvelope, sender);

================================================================================
The same gate, lifted one level up — SupportManager
================================================================================

+    // base implementation for subclasses to verify trade peer and update node address if changed
+    protected void onSupportMessage(DecryptedMessageWithPubKey decryptedMessageWithPubKey, SupportMessage networkEnvelope) {
+        Trade trade = tradeManager.getTrade(networkEnvelope.getTradeId());
+        if (trade == null) {
+            log.warn("Received {} for non-existing trade with tradeId {} and uid {}", networkEnvelope.getClass().getSimpleName(), networkEnvelope.getTradeId(), networkEnvelope.getUid());
+            return;
+        }
+
+        // update verified peer node address if changed
+        TradePeer verifiedPeer = trade.getVerifiedTradePeer(decryptedMessageWithPubKey);
+        if (verifiedPeer == null) throw new IllegalStateException("Received " + networkEnvelope.getClass().getSimpleName() + " from unknown peer " + networkEnvelope.getSenderNodeAddress() + " for tradeId=" + networkEnvelope.getTradeId() + " and uid=" + networkEnvelope.getUid());
+        else if (networkEnvelope.getSenderNodeAddress() != null && !networkEnvelope.getSenderNodeAddress().equals(verifiedPeer.getNodeAddress())) {
+            log.info("Updating verified peer node address from {} to {} based on support message of type {}", verifiedPeer.getNodeAddress(), networkEnvelope.getSenderNodeAddress(), networkEnvelope.getClass().getSimpleName());
+            trade.updateNodeAddress(verifiedPeer, networkEnvelope.getSenderNodeAddress()); // this can throw error for caller to catch and process
+        }
+    }

================================================================================
What the patch establishes
================================================================================

  identity is the key            a peer is selected by comparing the message's public key with the
                                 trade's known PubKeyRing (`getVerifiedTradePeer`), never by the
                                 address the message asserted
  addresses are derived, gated   an address change is a side effect of a verified message, and only
                                 after `trade.isDepositRequested()`
  failure is loud                an unverifiable peer is logged and dropped in onAckMessageAux, and
                                 raises in the support managers instead of silently re-pointing a peer

================================================================================
Deployment note
================================================================================

  At the time of the exploit the fix existed only as an open pull request: RetoSwap 1.4.0-reto had
  shipped on 2026-05-18, two days before the drain. RetoSwap's containment was operational — ban the
  attacker's onion address, raise the minimum client version to 2.0.0 through the version filter, and
  tell users to back up wallet files at
  ~/.local/share/Haveno-reto/xmr_mainnet/wallet (Linux) and
  ~/Library/Application Support/Haveno-reto/xmr_mainnet/wallet (macOS) in case recovery became
  possible. It did not: the proceeds were Monero.

  Trading was suspended again on 2026-06-16/17 for a separate weakness in dispute resolution, with
  losses still being assessed. That is a different defect in the same protocol, and it is worth
  keeping separate from this one: the arbitrator-spoofing case is closed by the patch above, and a
  second suspension does not reopen it.
