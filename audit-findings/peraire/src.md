Peraire-Bueno — the relay code, verbatim

Provenance. The code that Omakase leaned on is Flashbots' open-source relay, `flashbots/mev-boost-relay`. The
excerpts below are from the tree at `75823ce^` — the commit immediately before the patch of 2023-04-03 12:06 UTC,
i.e. the code a relay would have been running on April 2-3, 2023 when the maneuver executed. The relay actually
used was Ultrasound's, a deployment of the same open-source software; the court records that the relay "was not
checking the contents of the parent and state roots in the returned blockheader". Unmodified, no paraphrase.

  services/api/service.go   §1 handleGetPayload: verify the signature, look up the payload, hand it over
  services/api/service.go   §2 publication: a goroutine, errors dropped, and an env var that switches it off
  services/api/service.go   §3 the same env var at startup
  services/api/types.go     §4 unblinding: the proposer's roots are copied into the block, unexamined

================================================================================
1. services/api/service.go — handleGetPayload. Read it in order: the proposer's pubkey comes from the validator
   index in the body; the signature is verified over the message the proposer sent; the comment then asserts
   "we know the proposer is committed to this bid"; the payload is fetched by `payload.BlockHash()` — a field the
   proposer wrote — and returned. There is no comparison between the header the proposer signed and the bid the
   relay holds. parent_hash, state_root and every other field of that header are never read by this function.
================================================================================

func (api *RelayAPI) handleGetPayload(w http.ResponseWriter, req *http.Request) {
	api.getPayloadCallsInFlight.Add(1)
	defer api.getPayloadCallsInFlight.Done()

	ua := req.UserAgent()
	log := api.log.WithFields(logrus.Fields{
		"method":        "getPayload",
		"ua":            ua,
		"mevBoostV":     common.GetMevBoostVersionFromUserAgent(ua),
		"contentLength": req.ContentLength,
		"headSlot":      api.headSlot.Load(),
	})

	// Read the body first, so we can decode it later
	body, err := io.ReadAll(req.Body)
	if err != nil {
		if strings.Contains(err.Error(), "i/o timeout") {
			log.WithError(err).Error("getPayload request failed to decode (i/o timeout)")
			api.RespondError(w, http.StatusInternalServerError, err.Error())
			return
		}

		log.WithError(err).Error("could not read body of request from the beacon node")
		api.RespondError(w, http.StatusBadRequest, err.Error())
		return
	}

	payload := new(common.SignedBlindedBeaconBlock)
	capellaPayload := new(capella.SignedBlindedBeaconBlock)
	if err := json.NewDecoder(bytes.NewReader(body)).Decode(capellaPayload); err != nil {
		log.WithError(err).Debug("capella getPayload request failed to decode")
		bellatrixPayload := new(boostTypes.SignedBlindedBeaconBlock)
		if err := json.NewDecoder(bytes.NewReader(body)).Decode(bellatrixPayload); err != nil {
			log.WithError(err).Warn("bellatrix getPayload request failed to decode")
			api.RespondError(w, http.StatusBadRequest, err.Error())
			return
		}
		payload.Bellatrix = bellatrixPayload
	} else {
		payload.Capella = capellaPayload
	}

	log = log.WithFields(logrus.Fields{
		"slot":      payload.Slot(),
		"blockHash": payload.BlockHash(),
		"idArg":     req.URL.Query().Get("id"),
	})

	log.Debug("getPayload request received")

	proposerPubkey, found := api.datastore.GetKnownValidatorPubkeyByIndex(payload.ProposerIndex())
	if !found {
		log.Errorf("could not find proposer pubkey for index %d", payload.ProposerIndex())
		api.RespondError(w, http.StatusBadRequest, "could not match proposer index to pubkey")
		return
	}

	log = log.WithField("pubkeyFromIndex", proposerPubkey)

	// Get the proposer pubkey based on the validator index from the payload
	pk, err := boostTypes.HexToPubkey(proposerPubkey.String())
	if err != nil {
		log.WithError(err).Warn("could not convert pubkey to types.PublicKey")
		api.RespondError(w, http.StatusBadRequest, "could not convert pubkey to types.PublicKey")
		return
	}

	// Attempt verifying the signature for capella
	ok, err := boostTypes.VerifySignature(payload.Message(), api.opts.EthNetDetails.DomainBeaconProposerCapella, pk[:], payload.Signature())
	if !ok || err != nil {
		log.WithError(err).Debug("could not verify capella payload signature, attempting to verify signature for bellatrix")
		// Attempt verifying the signature for bellatrix
		ok, err := boostTypes.VerifySignature(payload.Message(), api.opts.EthNetDetails.DomainBeaconProposerBellatrix, pk[:], payload.Signature())
		if !ok || err != nil {
			log.WithError(err).Warn("could not verify payload signature")
			api.RespondError(w, http.StatusBadRequest, "could not verify payload signature")
			return
		}
	}

	// Once the signature is verified, we know the proposer is committed to this bid.
	signedAt := time.Now().UTC()

	// Get the response - from memory, Redis or DB
	// note that mev-boost might send getPayload for bids of other relays, thus this code wouldn't find anything
	getPayloadResp, err := api.datastore.GetGetPayloadResponse(payload.Slot(), proposerPubkey.String(), payload.BlockHash())
	if err != nil || getPayloadResp == nil {
		log.WithError(err).Warn("failed getting execution payload (1/2)")
		time.Sleep(time.Duration(timeoutGetPayloadRetryMs) * time.Millisecond)

		// Try again
		getPayloadResp, err = api.datastore.GetGetPayloadResponse(payload.Slot(), proposerPubkey.String(), payload.BlockHash())
		if err != nil {
			log.WithError(err).Error("failed getting execution payload (2/2) - due to error")
			api.RespondError(w, http.StatusBadRequest, err.Error())
			return
		} else if getPayloadResp == nil {
			log.Warn("failed getting execution payload (2/2)")
			api.RespondError(w, http.StatusBadRequest, "no execution payload for this request")
			return
		}
	}

	api.RespondOK(w, getPayloadResp)
	log = log.WithFields(logrus.Fields{
		"numTx":       getPayloadResp.NumTx(),
		"blockNumber": payload.BlockNumber(),
	})
	log.Info("execution payload delivered")

	// Save information about delivered payload
	go func() {
		err = api.redis.SetStats(datastore.RedisStatsFieldSlotLastPayloadDelivered, payload.Slot())
		if err != nil {
			log.WithError(err).Error("failed to save delivered payload slot to redis")

================================================================================
2. services/api/service.go — after the payload has already gone out, the block is published, asynchronously, in a
   goroutine whose error is discarded (`_, _ = ...`). Returning the payload and publishing it are two independent
   events, and the proposer is on the returning side of the split.
================================================================================

	// Publish the signed beacon block via beacon-node
	go func() {
		if api.ffDisableBlockPublishing {
			log.Info("publishing the block is disabled")
			return
		}
		signedBeaconBlock := SignedBlindedBeaconBlockToBeaconBlock(payload, getPayloadResp)
		_, _ = api.beaconClient.PublishBlock(signedBeaconBlock) // errors are logged inside
	}()
}

// --------------------
//  BLOCK BUILDER APIS

================================================================================
3. services/api/service.go — the switch that turns publication off entirely, read at startup. A deployment could
   run a relay that never published anything it unblinded.
================================================================================


	if os.Getenv("DISABLE_BLOCK_PUBLISHING") == "1" {
		api.log.Warn("env: DISABLE_BLOCK_PUBLISHING - disabling publishing blocks on getPayload")
		api.ffDisableBlockPublishing = true
	}

================================================================================
4. services/api/types.go — the unblinding step. `ParentRoot` and `StateRoot` are copied out of the blinded block
   the proposer signed, and the builder's payload is spliced into the body. Whatever the proposer put in those two
   fields becomes the block the relay will try to publish.
================================================================================

func SignedBlindedBeaconBlockToBeaconBlock(signedBlindedBeaconBlock *common.SignedBlindedBeaconBlock, executionPayload *common.VersionedExecutionPayload) *common.SignedBeaconBlock {
	var signedBeaconBlock common.SignedBeaconBlock
	capellaBlindedBlock := signedBlindedBeaconBlock.Capella
	bellatrixBlindedBlock := signedBlindedBeaconBlock.Bellatrix
	if capellaBlindedBlock != nil {
		signedBeaconBlock.Capella = &consensuscapella.SignedBeaconBlock{
			Signature: capellaBlindedBlock.Signature,
			Message: &consensuscapella.BeaconBlock{
				Slot:          capellaBlindedBlock.Message.Slot,
				ProposerIndex: capellaBlindedBlock.Message.ProposerIndex,
				ParentRoot:    capellaBlindedBlock.Message.ParentRoot,
				StateRoot:     capellaBlindedBlock.Message.StateRoot,
				Body: &consensuscapella.BeaconBlockBody{
					BLSToExecutionChanges: capellaBlindedBlock.Message.Body.BLSToExecutionChanges,
					RANDAOReveal:          capellaBlindedBlock.Message.Body.RANDAOReveal,
					ETH1Data:              capellaBlindedBlock.Message.Body.ETH1Data,
					Graffiti:              capellaBlindedBlock.Message.Body.Graffiti,
					ProposerSlashings:     capellaBlindedBlock.Message.Body.ProposerSlashings,
					AttesterSlashings:     capellaBlindedBlock.Message.Body.AttesterSlashings,
					Attestations:          capellaBlindedBlock.Message.Body.Attestations,
					Deposits:              capellaBlindedBlock.Message.Body.Deposits,
					VoluntaryExits:        capellaBlindedBlock.Message.Body.VoluntaryExits,
					SyncAggregate:         capellaBlindedBlock.Message.Body.SyncAggregate,
					ExecutionPayload:      executionPayload.Capella.Capella,

================================================================================
5. The defect in one paragraph
================================================================================

  A relay's whole value is that the payload stays hidden until the proposer has committed to something the relay
  can publish. This handler takes the commitment on trust: it verifies that the signature is the proposer's over
  the message the proposer chose, then looks the payload up by a field from that same message, and returns it —
  before publication, without checking that the rest of the header describes the bid it is about to reveal. A
  proposer can therefore sign a header that describes a block which can never exist (roots set to zero), receive a
  builder's private payload, learn the traders' bundled transactions, and publish a different block instead. The
  signature was real, the lookup succeeded, and nothing in the program noticed.
