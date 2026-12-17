zkSync Lite — ChangePubKeyOffchain mints operator fees without debiting the user (circuit accounting bug)

name  : zkSync Lite (zkfreebug)
date  : reported 2025-09 via Immunefi · bounty $200,000 · patched by Matter Labs · no user funds affected
impact: a valid proof can credit operator fees out of thin air, repeatable across blocks because the user nonce never increments
type  : accounting-invariant break inside the zk-circuit (tx_valid vs mutation-valid), not a cryptographic failure
src   : https://github.com/matter-labs/zksync
        https://github.com/matter-labs/zksync/blob/master/core/lib/circuit/src/circuit.rs
        fn change_pubkey_offchain ~L1901 · fn execute_op ~L788 · fn synthesize ~L111
        PoC: file src.md, cùng thư mục này


Disclosure note: This writeup describes a bug  in a validity-rollup circuit that can violate conservation of value. It was reported via @immunefi in September 2025 and ended up being awarded $200,000. It's already patched by the Matter Labs team. No user funds were affected. The bug is inside the zkSync Lite repo here.

TL;DR

In zkSync Lite, a ChangePubKeyOffchain operation could be treated as “valid” enough to accrue fees even when its pub_nonce did not match the account’s current nonce. That nonce mismatch prevented the first‑chunk state mutation (no balance debit, no nonce increment, no pubkey update), but the circuit still:

accumulated the fee into a per-token fees[] accumulator, and
credited fees[] to the operator at the end of the block.

This lets a malicious prover/sequencer mint operator fees out of thin air, and because the user nonce never increments, the same signed operation could be replayed across blocks.

This is accounting invariant break inside the circuit, not a cryptographic failure.

The minimal model of zkSync Lite

zkSync Lite is a zkRollup. The key security property is:

L1 does not re-execute every transaction.

The operator/prover submits a proof attesting that:

old_root → (apply ops) → new_root

If L1 verifies the proof, the transition is accepted.

That means any bug that allows an economically invalid state transition to satisfy the circuit constraints becomes on-chain truth once proven and verified.

How ops are processed: chunks, “validity”, and “mutation”

zkSync Lite processes each transaction across multiple chunks, and the circuit iterates over chunks.

An important optimization pattern (and the source of the trap here):

First chunk: do the real state mutation (debit balances, increment nonce, etc.).
Middle chunks: mostly check pubdata consistency.
Last chunk: do fee accounting.

Once you do this, you often end up with two notions of “valid”:

tx-valid: signatures, pubdata formatting, timestamps, type checks, etc.
mutation-valid: the stricter condition under which state actually changes.

This bug came from using the wrong one for fee accounting.

ChangePubKey: why the nonce in pubdata matters

ChangePubKey sets the account’s L2 signing key (pubkey hash). It supports multiple authorization modes (on-chain witness, auth facts, etc.). On L1, the contract verifies the pubkey change using a nonce parsed from pubdata.

L1: ZkSync.sol verifies ChangePubKey with op.nonce from pubdata

} else if (opType == Operations.OpType.ChangePubKey) {
    bytes memory opPubData = Bytes.slice(pubData, pubdataOffset, CHANGE_PUBKEY_BYTES);
    Operations.ChangePubKey memory op = Operations.readChangePubKeyPubdata(opPubData);

    if (onchainOpData.ethWitness.length != 0) {
        bool valid = verifyChangePubkey(onchainOpData.ethWitness, op);
        require(valid, "D");
    } else {
        bool valid = authFacts[op.owner][op.nonce] == keccak256(abi.encodePacked(op.pubKeyHash));
        require(valid, "E");
    }
}

L1: Operations.sol parses the nonce from pubdata

function readChangePubKeyPubdata(bytes memory _data) internal pure returns (ChangePubKey memory parsed) {
    uint256 offset = OP_TYPE_BYTES;
    (offset, parsed.accountId) = Bytes.readUInt32(_data, offset);
    (offset, parsed.pubKeyHash) = Bytes.readBytes20(_data, offset);
    (offset, parsed.owner) = Bytes.readAddress(_data, offset);
    (offset, parsed.nonce) = Bytes.readUInt32(_data, offset);
}

So there are effectively two nonce concepts in play:

the nonce in pubdata (consumed by L1 logic for ChangePubKey authorization paths), and
the account nonce in the L2 state tree (used for replay protection / ordering inside the rollup state).

These two must be consistent. That equality is one of the key anchors that prevents replay and ties a tx to current account state.

The bug in one sentence

In the circuit, ChangePubKeyOffchain could be considered “valid” even if pub_nonce != account.nonce, and in that case the circuit would skip user debit + nonce++, but would still accrue the fee and credit it to the operator.

That is fee minting.

Root cause

1) change_pubkey_offchain() returns tx_valid even when nonce mismatch prevents mutation

Inside core/lib/circuit/src/circuit.rs (fn change_pubkey_offchain(...)), the circuit builds a list of validity flags and combines them into tx_valid.

Importantly, pub_nonce equality is not included in tx_valid.
It’s checked separately and only gates first‑chunk mutation.

// Build is_valid_flags (pubdata correct, timestamp ok, signer checks, etc.)
// IMPORTANT: these do NOT include pub_nonce equality.
let tx_valid = multi_and(cs.namespace(|| "is_tx_valid"), &is_valid_flags)?;

// pub_nonce equality is checked here, but NOT included in tx_valid.
let is_pub_nonce_valid = CircuitElement::equals(
    cs.namespace(|| "is_pub_nonce_valid"),
    &cur.account.nonce,
    &op_data.pub_nonce,
)?;

// First-chunk state mutation requires pub_nonce equality (and other guards).
let is_valid_first = multi_and(
    cs.namespace(|| "is_valid_first"),
    &[
        tx_valid.clone(),
        is_first_chunk,
        is_pub_nonce_valid,
        no_nonce_overflow,
        is_special_nft_token.not(),
    ],
)?;

// Only if is_valid_first: update pubkey hash, increment nonce, debit fee.
cur.account.pub_key_hash = CircuitElement::conditionally_select(
    cs.namespace(|| "mutated_pubkey_hash"),
    &op_data.new_pubkey_hash,
    &cur.account.pub_key_hash,
    &is_valid_first,
)?;
cur.account.nonce = CircuitElement::conditionally_select_with_number_strict(
    cs.namespace(|| "update cur nonce"),
    Expression::from(&cur.account.nonce.get_number()) + Expression::u64::<CS>(1),
    &cur.account.nonce,
    &is_valid_first,
)?;
cur.balance = CircuitElement::conditionally_select_with_number_strict(
    cs.namespace(|| "updated cur balance"),
    updated_balance,
    &cur.balance,
    &is_valid_first,
)?;

// The function returns tx_valid, which did NOT require pub_nonce equality.
Ok(tx_valid)

Consequence:

If the prover supplies a mismatched nonce (op_data.pub_nonce != cur.account.nonce):
tx_valid can still be true (all other checks pass),
is_valid_first becomes false (mutation blocked),
user does not get debited,
user nonce does not increment,
function still returns Ok(tx_valid) to the caller as “valid”.

At that point the remaining question is: do fees follow is_valid_first or tx_valid? They followed the wrong one.

2) execute_op() accumulates fees without tying it to first‑chunk mutation

Still in core/lib/circuit/src/circuit.rs (fn execute_op(...)), fee handling is split across chunks:

latch the fee token ID on the first chunk,
add the fee to fees[] on the last chunk.

Token latching:

let new_last_token_id = AllocatedNum::conditionally_select(
    cs.namespace(|| {
        "ensure that token_id for token is only taken on the first
    chunk"
    }),
    &cur.token.get_number(),
    last_token_id,
    &global_variables.chunk_data.is_chunk_first,
)?;
*last_token_id = new_last_token_id.clone();

Fee accumulation:

for (i, fee) in fees.iter_mut().enumerate() {
    let sum = Expression::from(&*fee) + Expression::from(&op_data.fee.get_number());

    let is_token_correct = Boolean::from(Expression::equals(
        cs.namespace(|| format!("is token equal to number {}", i)),
        &new_last_token_id,
        Expression::constant::<CS>(E::Fr::from_str(&i.to_string()).unwrap()),
    )?);

    let should_update = Boolean::and(
        cs.namespace(|| format!("should update fee number {}", i)),
        &is_token_correct,
        &global_variables.chunk_data.is_chunk_last.clone(),
    )?;

    *fee = Expression::conditionally_select(
        cs.namespace(|| format!("update fee number {}", i)),
        sum,
        &fee.clone(),
        &should_update,
    )?;
}

What’s missing is the key invariant tie:

no dependency on is_valid_first,
no dependency on “did we actually debit the user”.

So you can end up in the broken state:

first chunk: mutation blocked due to nonce mismatch
last chunk: fee still added to fees[]

3) End of block: operator is credited from fees[] unconditionally

Finally, at the end of synthesize() the circuit credits the operator using the accumulated fees[]:

for i in 0..fees_len {
    validator_balances_processable_tokens[i] = allocate_sum(
        cs.namespace(|| format!("validator balance number i {}", i)),
        &validator_balances_processable_tokens[i],
        &fees[i],
    )?;
}

No conservation check ties operator credited to users debited for this path. If fees[] increased, the operator balance subtree root changes and becomes part of the final proven state root.

Putting it all together:

A ChangePubKeyOffchain with a mismatched pub_nonce passes tx_valid, because pub_nonce equality isn't part of is_valid_flags.
The first‑chunk state mutation fails (is_valid_first == false), so the user is not debited and nonce doesn't increment.
The per‑chunk validity op_valid is still enforced true on each chunk (since CPk's tx_valid remains true).
On the last chunk, the circuit adds op_data.fee to the per‑token accumulator fees[].
At the end of the block, the circuit always applies fees[] to the operator account, crediting the operator even though no user was charged.
Because the user nonce didn't change, the same signed CPk can be replayed in later blocks to mint again.

That's a straight conservation of value violation implemented at the circuit level, so L1 will accept a valid proof that contains this mint.

Exploit explanation

Once you spot the split between tx_valid and is_valid_first, the exploit is straightforward for anyone who can build the witness/proof:

Craft a ChangePubKey op where all non-nonce checks pass:
pubdata chunks consistent,
signature checks pass,
timestamps pass,
correct tx type, etc.
Supply a mismatched pub_nonce:
signature/message construction uses the state nonce (cur.account.nonce),
pubdata includes op_data.pub_nonce,
tx_valid does not require they match.
Because of the mismatch:
is_valid_first = false,
user debit / nonce++ / pubkey update does not execute.
On the last chunk, fee accounting still adds the fee into fees[].
End of block: operator gets credited by fees[].
Because the user nonce didn’t change, the same signed operation can be replayed in later blocks to mint again.

Anyone controlling (or colluding with) the prover/sequencer/operator, the party constructing the witness/proof. This is exactly the adversary validity rollups must withstand for safety.

PoC

I build a block witness with a ChangePubKeyOffchain where pub_nonce in the pubdata/op_data is 1 even though the account's nonce is 0. That keeps tx_valid true but prevents the first‑chunk mutation from happening, so the user isn't debited and the nonce doesn't increment. I include the same signed CPk twice to show it can be replayed because the nonce never changes. The circuit synthesizes successfully (no unsatisfied constraints), the operator's balance increases by 2 × fee, and the user's balance and nonce stay exactly the same; the pre‑fees root equals the initial root (no mutation), and the post‑fees root differs (operator credited).

PoC code: src.md (poc_change_pubkey_fee_credited_without_user_debit_when_pub_nonce_mismatch.rs), giữ nguyên văn.

Output

running 1 test
PoC: ChangePubKeyOffchain pub_nonce mismatch allows fee minting
- Account nonce (cur.account.nonce): 0
- Mismatched pub_nonce in pubdata/op_data: 1
- Fee amount per op: 5000
- Number of repeated ops: 2
- Operator balance before fees: 0
- Operator balance after fees: 10000
- User balance before (tree): 1000000
- User balance after (tree): 1000000
- Root before fees equals initial root: true
- Root after fees differs (operator credited): true
test poc_change_pubkey_fee_credited_without_user_debit_when_pub_nonce_mismatch has been running for over 60 seconds
test poc_change_pubkey_fee_credited_without_user_debit_when_pub_nonce_mismatch ... ok

test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 82.15s

The circuit constraints are satisfied, the user state did not change before fees (so the CPk mutation didn't run), yet the operator got credited by 2 × 5000 in the chosen token after including the same CPk twice.

Impact

Direct mint into operator balances in processable tokens.
Unbounded over time: per‑op fee encoding limits cap one operation, but a malicious operator can include many ops per block and repeat across blocks.
Once minted in the rollup state, operator can attempt to realize value via normal withdrawal flows.

Why this is a great bug pattern to remember

It’s not a broken signature scheme.
It's not a missing constraint.
It’s a control-flow / meaning mismatch between:
valid for the op selector and
valid for state mutation and fee charging.
