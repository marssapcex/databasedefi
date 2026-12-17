Peraire-Bueno — the patch

Flashbots shipped the fix the following day (press reporting of the case repeats it as "patched within 24
hours"). The commit is `75823ce8d3690c08b3e7b64801d2b62e860ea623`, 2023-04-03 12:06 UTC, "Publish block before
returning to proposer (#330)". The diff below is the whole of its change to `services/api/service.go`, unmodified.

The one-line shape: the relay now publishes the block to the beacon network itself, and only then answers
`getPayload`. The payload can no longer be seen without the block going out, so a proposer cannot unblind a
builder's block and publish something else. The `DISABLE_BLOCK_PUBLISHING` escape hatch is deleted at the same
time, and the 1s delay exists to let the block propagate before the proposer's own response lands.

commit 75823ce8d3690c08b3e7b64801d2b62e860ea623
Author: Chris Hager <chris@linuxuser.at>
Date:   Mon Apr 3 12:06:49 2023 +0200

    Publish block before returning to proposer (#330)
    
    * publish block first
    
    * Add concurrent release of the execution payload
    
    * Fix capture
    
    * Update logging
    
    * Log the whole URI
    
    * add 1s delay on returning getPaylaod
    
    * fix naming
    
    ---------
    
    Co-authored-by: Mateusz Morusiewicz <11313015+Ruteri@users.noreply.github.com>

diff --git a/services/api/service.go b/services/api/service.go
index ec80799..9ab343e 100644
--- a/services/api/service.go
+++ b/services/api/service.go
@@ -72,6 +72,7 @@ var (
 	numActiveValidatorProcessors = cli.GetEnvInt("NUM_ACTIVE_VALIDATOR_PROCESSORS", 10)
 	numValidatorRegProcessors    = cli.GetEnvInt("NUM_VALIDATOR_REG_PROCESSORS", 10)
 	timeoutGetPayloadRetryMs     = cli.GetEnvInt("GETPAYLOAD_RETRY_TIMEOUT_MS", 100)
+	getPayloadResponseDelayMs    = cli.GetEnvInt("GETPAYLOAD_DELAY_MS", 1000)
 
 	apiReadTimeoutMs       = cli.GetEnvInt("API_TIMEOUT_READ_MS", 1500)
 	apiReadHeaderTimeoutMs = cli.GetEnvInt("API_TIMEOUT_READHEADER_MS", 600)
@@ -154,7 +155,6 @@ type RelayAPI struct {
 
 	// Feature flags
 	ffForceGetHeader204           bool
-	ffDisableBlockPublishing      bool
 	ffDisableLowPrioBuilders      bool
 	ffDisablePayloadDBStorage     bool // disable storing the execution payloads in the database
 	ffDisableSSEPayloadAttributes bool // instead of SSE, fall back to previous polling withdrawals+prevRandao from our custom Prysm fork
@@ -238,11 +238,6 @@ func NewRelayAPI(opts RelayAPIOpts) (api *RelayAPI, err error) {
 		api.ffForceGetHeader204 = true
 	}
 
-	if os.Getenv("DISABLE_BLOCK_PUBLISHING") == "1" {
-		api.log.Warn("env: DISABLE_BLOCK_PUBLISHING - disabling publishing blocks on getPayload")
-		api.ffDisableBlockPublishing = true
-	}
-
 	if os.Getenv("DISABLE_LOWPRIO_BUILDERS") == "1" {
 		api.log.Warn("env: DISABLE_LOWPRIO_BUILDERS - allowing only high-level builders")
 		api.ffDisableLowPrioBuilders = true
@@ -981,6 +976,18 @@ func (api *RelayAPI) handleGetPayload(w http.ResponseWriter, req *http.Request)
 		}
 	}
 
+	// Publish the signed beacon block via beacon-node
+	signedBeaconBlock := SignedBlindedBeaconBlockToBeaconBlock(payload, getPayloadResp)
+	code, err := api.beaconClient.PublishBlock(signedBeaconBlock) // errors are logged inside
+	if err != nil {
+		log.WithError(err).WithField("code", code).Error("failed to publish block")
+		api.RespondError(w, http.StatusBadRequest, "failed to publish block")
+		return
+	}
+
+	// give the beacon network some time to propagate the block
+	time.Sleep(time.Duration(getPayloadResponseDelayMs) * time.Millisecond)
+
 	api.RespondOK(w, getPayloadResp)
 	log = log.WithFields(logrus.Fields{
 		"numTx":       getPayloadResp.NumTx(),
@@ -1014,16 +1021,6 @@ func (api *RelayAPI) handleGetPayload(w http.ResponseWriter, req *http.Request)
 			log.WithError(err).Error("failed to increment builder-stats after getPayload")
 		}
 	}()
-
-	// Publish the signed beacon block via beacon-node
-	go func() {
-		if api.ffDisableBlockPublishing {
-			log.Info("publishing the block is disabled")
-			return
-		}
-		signedBeaconBlock := SignedBlindedBeaconBlockToBeaconBlock(payload, getPayloadResp)
-		_, _ = api.beaconClient.PublishBlock(signedBeaconBlock) // errors are logged inside
-	}()
 }
 
 // --------------------


================================================================================
What the patch does not do, and what came after
================================================================================

  The patch removes the *incentive*: publication is no longer the proposer's choice, so a forged header buys
  nothing. It does not add the field-level check the court described — that the signed header matches the stored
  bid — and the relay still keys the payload lookup on a proposer-supplied block hash. Later commits hardened the
  edges: `3025635` (2023-04-05) double-checks the execution payload header, `4fe6831` (2023-04-26) adds a
  proposer-index check on getPayload, and `a79812d` adds a getHeader cutoff so bids stop being offered near the
  end of the slot. Across 2023 the relay grew from "trust the proposer's commitment" to "publish first, check
  everything, and answer last", which is the durable lesson of the incident rather than any single hunk.

  The other lesson is structural. The bug was not in the trades, the bots, or the token: it was in the boundary
  between two pieces of software that disagreed about what a signature meant. One side read it as "this block will
  be published"; the other read it as "this pubkey signed these bytes". Wire fraud needs a statement that is false
  and relied upon; a boundary like that produces a failure that is neither.
