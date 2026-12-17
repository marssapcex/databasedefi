Syscoin — one burn transaction, two meanings, and 5 billion SYS released against nothing

name  : Syscoin bridge (UTXO <-> NEVM) — folder syscoin
date  : exploited 2026-06-07 · preliminary postmortem 2026-06-07 · full postmortem 2026-06-15 · Core hardening 2026-07-06 / 2026-07-11
impact: 5,000,000,000 SYS released on the UTXO side with no burn behind it (~$8.56M at the day's close, 568% of circulating supply); returned in full by the attacker and burned to OP_RETURN; bridge still paused
type  : differential parsing — the relay reads only the first asset commitment of a burn, consensus lets a later commitment overwrite the same output, and assetGuid 123456 resolves as native SYS
src   : SyscoinRelay 0xd714E7915362FF89388025F584726E6dF26D20f9 (NEVM, verified) — contracts/SyscoinRelay.sol, parseFirstAssetCommitmentInTx — src.md §1
        https://github.com/syscoin/syscoin @ master — src/primitives/transaction.cpp, CMutableTransaction::LoadAssets — src.md §2
        fix: commits 32bdba938 (2026-07-06) and bf7a7e2d8 (2026-07-11) in syscoin/syscoin — fix.md
        PoC/evidence: poc.md · postmortem: https://syscoin.org/news/technical-postmortem-syscoin-bridge-incident-recovery-and-remediation

## What the bridge promises, and the assumption underneath

Syscoin runs two layers: a Bitcoin-derived UTXO chain and NEVM, an EVM side. SYS moves between them one-for-one;
to leave NEVM a user freezes and burns an ERC-20 through SyscoinERC20Manager, and the relay verifies an SPV proof
of that burn against a Syscoin block header before telling SyscoinVaultManager to release native SYS. The
promise is "every release is backed by a burn". The assumption is stronger and less stated: that both layers,
reading the same burn transaction, agree on which asset was burned.

A burn transaction carries an asset allocation, a list of (assetGuid, output index, amount) commitments packed
into an OP_RETURN. Nothing in the format says an output index may appear once and only once. On 2026-06-07 it
appeared twice, and the two readers disagreed.

## The mismatch, in code

The relay, on-chain and in Solidity, reads the allocation like this (src.md §1):

    for (uint assetIndex = 0; assetIndex < numAssets; assetIndex++) {
        if (assetIndex == 0) {
            (assetGuid, pos) = parseVarInt(txBytes, pos, maxVal);

Only commitment zero produces an assetGuid. Later commitments are walked over purely to advance the offset. The
function is honestly named `parseFirstAssetCommitmentInTx`, and `scanBurnTx` hands its `assetGuid` straight to
`syscoinVaultManager.processTransaction(txHash, value, destinationAddress, assetGuid)`.

Consensus reads the same bytes differently (src.md §2). `CMutableTransaction::LoadAssets()` iterates every
commitment and writes the outcome into the output:

    CAssetCoinInfo& coinInfo = vout[nOut].assetInfo;
    coinInfo.nAsset = nAsset;
    coinInfo.nValue = voutAsset.nValue;

There is no uniqueness check on `nOut`. A second commitment naming the same output silently replaces the first,
so the node's final view of the output is whatever the last commitment said — in this incident, asset 4, the
attacker's custom TEST2 token. The relay's view was commitment zero: assetGuid 123456, which
SyscoinVaultManager special-cases as native SYS/SYSX.

One transaction. Two canonical forms. The release path believed the native one.

## Attack

1. Create a custom bridge asset. The attacker registered and tested a token first, bridging 1,000 TEST into UTXO
   asset 3 — a probe of the custom-asset path that was never spent, which says the discrepancy was understood
   before it was used.
2. Register TEST2 as asset 4, then build a version-141 allocation burn whose payload carries two commitments for
   the same output index: assetGuid 123456 (native SYS) with 5,000,000,000 SYS, and assetGuid 4 (TEST2) with the
   same amount and output.
3. Submit it through the relay with a genuine SPV proof — header hash, merkle branch, block 934,649. The
   transaction is real; only its meaning is contested. The relay's parser reads commitment zero, the source
   transaction validates as a native-SYS burn, and SyscoinVaultManager releases 5,000,000,000 SYS to the
   attacker's address with no burn on NEVM behind it.
4. Split. The mint landed at sys1qgaelv690g7wwp2xchfdh0enf5uewzq5sm9wvcw, was moved whole in one transaction,
   and was divided into ~4B and ~1B across two addresses.

The attacker forged no proof — constructing a valid SPV proof for a nonexistent transaction would mean breaking
SHA-256. They forged a payload that one parser reads as valid, which is a different and cheaper problem.

## Aftermath and recovery

Syscoin halted the bridge the same day, published a preliminary postmortem that evening naming the flaw and all
three transaction hashes, and asked exchanges to freeze or watch the tainted trail. The attacker was contacted
on-chain, returned all 5,000,000,000 SYS to the official recovery address sys1qdytsq5am9a7y6hweenl925g3y
xtlrvl9fls0yg in two transactions, and Syscoin burned the returned coins to a plain OP_RETURN so they could never
be spent. Supply returned to its pre-incident value; realised loss is zero.

Everything that is not a number did not come back. Circulating supply had been inflated 568% in one transaction,
SYS was already down sharply, and the bridge remains paused pending the remediation that fix.md documents.

## Fix

Syscoin's stated invariant is the right one: a burn proof must map to exactly one asset identity, and Core and
the relay must derive that identity identically — or refuse. Consensus-side that became real code within a
month (fix.md): `CheckAssetAllocationCanonical` in `src/services/assetconsensus.cpp` (commit 32bdba938,
2026-07-06) rejects duplicate assets and duplicate output indices in an allocation, requires a single asset where
the bridge path demands one, and commit bf7a7e2d8 (2026-07-11) finished the boundary hardening. The deployed
relay contract has no public replacement, so the release half of the mismatch is unverifiable from outside.

Generalised, the lesson is the one bridge designers keep rediscovering: two components parsing the same bytes is
two specifications. Canonicalisation has to happen once, at the boundary, with a single accepted encoding —
duplicate indices rejected, asset identity derived from one place, and the release path forced to consume exactly
that derived value rather than its own local reading.

## Timeline (UTC)

    2026-06-07  ~08:19  relay tx 0x0021cc76…7868 submits the ambiguous burn; 5B SYS released at
                        sys1qgaelv690g7wwp2xchfdh0enf5uewzq5sm9wvcw
    2026-06-07  later   balance moved whole, split ~4B / ~1B; bridge paused; preliminary postmortem posted
    2026-06-09  recovery address published; attacker makes contact
    2026-06-10  exchanges told they can reopen native SYS deposits and withdrawals
    2026-06-15  full technical postmortem: duplicate asset commitments, cross-layer interpretation mismatch
    June 2026   5B SYS returned in two transactions (ce9671d1e5d1fa4d…a7a8fc9d and
                e079e10ceae81d30…cb100debd), burned to OP_RETURN (698d5def75199af0…1eddafd36)
    2026-07-06  Core: "Harden asset allocation bridge validation" (32bdba938)
    2026-07-11  Core: "Complete bridge proof and parser hardening" (bf7a7e2d8); bridge still paused
