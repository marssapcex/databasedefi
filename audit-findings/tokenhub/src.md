BNB Token Hub — the IAVL proof code, verbatim

Provenance. cosmos/iavl, file proof.go, at commit 6c1300ae54a9bb851e77dbcc4ba4b21832279027 — the
commit BSC itself cites in PR #1121 as the vulnerable revision, vendored into the node software and
reached through the `iavlMerkleProofValidate` precompile at address 101 (`0x65`). Unmodified, no
paraphrase. The precompile around it only decoded the submitted `ProofOps` and called `Validate()`,
so the library's behaviour was the chain's behaviour.

  §1  the proof node — two mutable halves, no invariant in the type
  §2  Hash — the branch that never reads pin.Right
  §3  pathToLeaf — where the invariant was true by construction, and why the verifier could not rely
      on it

================================================================================
§1  ProofInnerNode
================================================================================

type ProofInnerNode struct {
	Height  int8   `json:"height"`
	Size    int64  `json:"size"`
	Version int64  `json:"version"`
	Left    []byte `json:"left"`
	Right   []byte `json:"right"`
}

Both fields are ordinary byte slices, both come off the wire in a submitted proof, and nothing in the
type, the decoder or the caller states that at most one may be populated.

================================================================================
§2  Hash — verbatim, pre-fix
================================================================================

func (pin ProofInnerNode) Hash(childHash []byte) ([]byte, error) {
	hasher := sha256.New()

	buf := bufPool.Get().(*bytes.Buffer)
	buf.Reset()
	defer bufPool.Put(buf)

	err := encoding.EncodeVarint(buf, int64(pin.Height))
	if err == nil {
		err = encoding.EncodeVarint(buf, pin.Size)
	}
	if err == nil {
		err = encoding.EncodeVarint(buf, pin.Version)
	}

	if len(pin.Left) == 0 {
		if err == nil {
			err = encoding.EncodeBytes(buf, childHash)
		}
		if err == nil {
			err = encoding.EncodeBytes(buf, pin.Right)
		}
	} else {
		if err == nil {
			err = encoding.EncodeBytes(buf, pin.Left)
		}
		if err == nil {
			err = encoding.EncodeBytes(buf, childHash)
		}
	}
	if err != nil {
		return nil, fmt.Errorf("failed to hash ProofInnerNode: %v", err)
	}

	_, err = hasher.Write(buf.Bytes())
	if err != nil {
		return nil, err
	}
	return hasher.Sum(nil), nil
}

The pre-image is: height ‖ size ‖ version ‖ (child ‖ right) or (left ‖ child). Note what is absent
from the `else` branch: `pin.Right`. A node can therefore carry a right child that contributes
nothing to the digest — 32 bytes of unauthenticated, attacker-chosen data travelling inside a
structure whose entire purpose is authentication.

================================================================================
§3  pathToLeaf — the invariant, true on the honest path
================================================================================

	// Note that we do not store the left child in the ProofInnerNode when we're going to add the
	// left node as part of the path, similarly we don't store the right child info when going down
	// the right child node. This is done as an optimization since the child info is going to be
	// already stored in the next ProofInnerNode in PathToLeaf.
	if bytes.Compare(key, node.key) < 0 {
		// left side
		rightNode, err := node.getRightNode(t)
		if err != nil {
			return nil, err
		}

		pin := ProofInnerNode{
			Height:  node.subtreeHeight,
			Size:    node.size,
			Version: nodeVersion,
			Left:    nil,
			Right:   rightNode.hash,
		}
		*path = append(*path, pin)

		leftNode, err := node.getLeftNode(t)
		…
	}
	// right side
	leftNode, err := node.getLeftNode(t)
	if err != nil {
		return nil, err
	}

	pin := ProofInnerNode{
		Height:  node.subtreeHeight,
		Size:    node.size,
		Version: nodeVersion,
		Left:    leftNode.hash,
		Right:   nil,
	}
	*path = append(*path, pin)

A tree only ever emits one of the two, because the other side is the child being walked and is
already present as the next node in the path. That is an *assumption about the producer*. The
consumer — `Verify`, which is handed a proof by whoever wants the bridge to release funds — had no
corresponding check. Every proof a relayed package carried was a proof supplied by an attacker-shaped
caller, and it was hashed with a function that trusted the producer to be the tree.

================================================================================
The consumer, for completeness
================================================================================

The precompile's `Run` took `| payload length | payload |` where payload was a protobuf-encoded
`ProofOps`, decoded it into a `MultiStoreProofOp` and called `kvmp.Validate()`; `Validate` calls
`Verify(root)` per op and then `VerifyItem(key, value)`. Both of those are correct functions. One of
them was computing a root over a structure with a free field.
