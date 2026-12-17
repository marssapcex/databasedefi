BNB Token Hub — the patches, verbatim

Two fixes, in two repositories, for the same missing invariant.

================================================================================
§1  cosmos/iavl — reject a node with both children set
================================================================================

File proof.go, `ProofInnerNode.Hash`, current master (the guard is the only change to the body):

//----------------------------------------
// ProofInnerNode
// Contract: Left and Right can never both be set. Will result in a empty `[]` roothash

type ProofInnerNode struct {
	Height  int8   `json:"height"`
	Size    int64  `json:"size"`
	Version int64  `json:"version"`
	Left    []byte `json:"left"`
	Right   []byte `json:"right"`
}

	…
	err := encoding.EncodeVarint(buf, int64(pin.Height))
	if err == nil {
		err = encoding.EncodeVarint(buf, pin.Size)
	}
	if err == nil {
		err = encoding.EncodeVarint(buf, pin.Version)
	}

	if len(pin.Left) > 0 && len(pin.Right) > 0 {
		return nil, errors.New("both left and right child hashes are set")
	}

	if len(pin.Left) == 0 {
		…

The struct comment states the contract; the `if` enforces it on every proof the library ever hashes.
Three lines, at the only place where a caller-supplied node becomes a digest.

================================================================================
§2  bnb-chain/bsc — a verifier in front of the precompile
================================================================================

BSC could not adopt the iavl change directly: consensus has to be preserved, including re-execution of
the exploit transaction itself when a node replays its history. So the invariant was enforced one
layer up, in the precompile, behind a fork.

  v1.1.15  PR #1109, "nanofork: block exploitation accounts and suspend cross chain bridge related
           precompile contracts" — the bridge precompiles return `"suspend"` and the attacker's
           addresses go on a blacklist:

               // This is introduced because of the Tendermint IAVL Merkle Proof verification exploitation.
               var NanoBlackList = []common.Address{
                   common.HexToAddress("0x489A8756C18C0b8B24EC2a2b9FF3D4d447F79BEc"),
                   common.HexToAddress("0xFd6042Df3D74ce9959922FeC559d7995F3933c55"),

  v1.1.16  PR #1121, "vm: add two proof verifier to fix the vulnerability in range proof" — a new
           precompile variant that refuses the proof shapes the exploit needed:

               func (c *iavlMerkleProofValidateMoran) Run(input []byte) (result []byte, err error) {
                   c.basicIavlMerkleProofValidate.verifiers = []merkle.ProofOpVerifier{
                       forbiddenAbsenceOpVerifier,
                       singleValueOpVerifier,
                       multiStoreOpVerifier,
                       forbiddenSimpleValueOpVerifier,
                   }
                   return c.basicIavlMerkleProofValidate.Run(input)
               }

           with the decisive one:

               func singleValueOpVerifier(op merkle.ProofOperator) error {
                   if op == nil {
                       return nil
                   }
                   if valueOp, ok := op.(iavl.IAVLValueOp); ok {
                       if len(valueOp.Proof.Leaves) != 1 {
                           return cmn.NewError("range proof suspended")
                       }
                       for _, innerNode := range valueOp.Proof.LeftPath {
                           if len(innerNode.Right) > 0 && len(innerNode.Left) > 0 {
                               return cmn.NewError("both right and left hash exit!")
                           }
                       }
                   }
                   return nil
               }

           and the precompile wiring that turns the list on:

               kvmp.SetVerifiers(c.verifiers)
               valid := kvmp.Validate()

================================================================================
§3  The regression test carries the exploit
================================================================================

PR #1121's test uses the real thing, not a synthetic proof — the comment and the first bytes of the
input:

	// Bytest1 is the inputs of exploit tx 0x05356fd06ce56a9ec5b4eaf9c075abd740cae4c21eab1676440ab5cd2fe5c57a
	bytest1, _ := hex.DecodeString("000000000000000000000000000000000000000000000000000000000000050869626300…")

and asserts that the new precompile still accepts the *legitimate* input while the verifier rejects
the forged one. That is the right shape for this class of bug: keep the exploit's bytes as a fixture,
because the invariant is about what a proof is allowed to look like, not about who sent it.

================================================================================
§4  What changed in the wider ecosystem
================================================================================

  Cosmos  The IAVL issue was disclosed alongside a second, unrelated one (dubbed Dragonberry, an IBC
          verification flaw); every consumer of the affected IAVL proofs was told to upgrade, and
          range proofs were generally deprecated in favour of ICS23, which has no range proofs at
          all and therefore no such second channel.
  BSC     The two bridge precompiles were suspended for the fork that halted the chain, then restored
          with verifiers; 1.02M BNB of the mint was locked and burned in the following quarterly burn.
  Lesson  The invariant belongs in the type or in the decoder: if a proof node has two fields, at
          most one may be non-empty, and that has to be an error before any bytes are hashed.
