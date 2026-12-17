Chainflip — a stranger in the peer-to-peer layer, and $12.6M signed by keys that were never asked to sign

name  : Chainflip — folder chainflip
date  : attacker validator registered 2026-11-20 · drain 2026-11-21 06:41-11:24 UTC · patched network 2026-11-23
impact: ~$12.6M — 133.34425053 BTC, 520.2243399 ETH, 3,249,631.41 USDC, 758,141.33 USDT: essentially every asset in the Bitcoin and Ethereum vaults
type  : memory-safety flaw in the P2P library (libzmq 4.3.2) reachable from a registered-but-unelected validator -> remote code execution on validators -> theft of FROST key shares -> vault transactions signed outside the protocol
src   : https://github.com/chainflip-io/chainflip-backend @ main, Cargo.toml L203 (binding to rust-zmq chainflip-v0.9.2+2) and engine/p2p/src/core/socket.rs — src.md §1-3
        https://github.com/chainflip-io/rust-zmq @ chainflip-v0.9.2+2 = cada1fc7, vendoring libzmq 4.3.2
        no public patch — fix.md · PoC/evidence: poc.md
        incident reports: https://chainflip.io/blog/incident-report-vault-exploit-21-november-2026-part-1 (2026-11-23) · part-2 (2026-11-27)

## What Chainflip is, and where trust actually sits

Chainflip signs cross-chain transfers with a FROST threshold key: no validator holds a vault key, each holds a
share, and 100 of up to 150 authority-set members must cooperate for the vault to sign. The vault contracts do
their part properly — the Ethereum vault checks that a schnorr signature verifies against the current aggregate
key and consumes a nonce through KeyManager, so it cannot be replayed.

Which means the security of the money is not in the contracts, it is in the operational fact that no single
machine can produce 100 shares. And the machines that hold shares must accept network connections from any
validator that has registered, because a new validator has to be reachable before it can be considered for the
authority set. That is the seam: untrusted code on the wire, in the same process as the key shares.

## Preconditions the attacker cleared with 20,500 FLIP

On 2026-11-20 at 11:00:18 the account cFMH2YX722cFGNemZ5tbZnq7XvYZ3xWyTRdLrW1cLgyrJtEKe registered as a
validator with the minimum stake. Sixteen minutes later it published a P2P identity. It never entered the active
set — no election, no share, no governance vote. Registration was enough for existing validators to open peer
connections to it and, crucially, to accept its traffic.

## The break: memory-unsafe transport, one address space

At 06:41 UTC on 2026-11-21 the Bitcoin vault's coins started moving. By the time it was over the attacker had
signed for both vaults. Chainflip's account of the mechanism: the P2P layer is built on ZeroMQ, and the
validator software was linked against libzmq 4.3.2 (workspace dependency pinned to the chainflip-io fork at tag
chainflip-v0.9.2+2, which vendors zeromq-src 0.1.10+4.3.2 — src.md §1-3). A memory-safety flaw in that library,
triggered by a peer, gave the attacker code execution on validator hosts. From there the key shares stored on
those hosts were copied out.

Nothing in the vaults, the FROST implementation or the State Chain logic was wrong. The failure is one layer
down and one abstraction up: a C library parsing attacker bytes inside a process whose heap also contains key
shares. Threshold signing assumes share isolation and machine integrity; both assumptions were local to a host,
and both were false.

## The signature that no one asked for

With enough shares the attacker could produce a valid signature while bypassing the ceremony entirely. The
Ethereum vault was drained at 07:10:59 in block 26,461,896 by
0xc928950f79b4e4697af674310d1f3a08c2659adc4d60e719f3af90ab023ff20f calling transferBatch on the vault
0xf5e10380…2Bcc: 520.2243399 ETH, 3,249,631.41 USDC and 758,141.33 USDT to 0x7d14a719…1Eaf. The signature
verified, consumeKeyNonce accepted it, and the contract had nothing to revert — from its perspective this was a
legitimate payout.

The fingerprint is the nonce: 190262553000735942938746936035352881278, 39 digits, against the KeyManager's
counter at 314,568 moving to 314,569. Bitquery examined all 299,677 signatures the contract accepted between
2023 and 2026-11-21 11:23 UTC and found exactly one outside the running sequence. A nonce is a tripwire here,
not a defence: the anomaly proves the message was produced off-band, but by the time anyone reads it the vault
is empty. The proceeds were swapped on Uniswap within two minutes and 2,909 ETH went into Tornado Cash between
07:12:59 and 07:19:11.

## Bitcoin: two UTXOs, key-path, and a second bite

The Bitcoin vault lost 122.86137042 BTC at 06:41 — two Taproot UTXOs of 118.77 and 4.09 BTC, spent by key
path, which only the aggregate key can do. The network forced a rotation at 08:10:12 (executed 08:14:54, new key
shares live at 08:21:48), and at 11:24:18 the attacker took a further 10.48288011 BTC with the same key. A
rotation re-secures future signatures; it cannot re-secure coins the retired key can still spend, and it cannot
un-spend those already moved.

Meanwhile the Ethereum side could not even rotate cleanly: the key change confirmed at 08:53:35, held up behind
63 payouts that kept being signed with the compromised key until that moment.

## Response

Defimon flagged the drain at 07:33, before Chainflip's own monitoring. Full Safe Mode — deposits, withdrawals,
swaps, quotes suspended — was announced at 09:14; by then nothing was left to protect. The governance multisig
suspended the Ethereum vault contract at 10:00:11, which prevents further vault-key transfers on that contract
but does not touch signatures already produced elsewhere. The attacker's account was struck from the peer list
at 12:37:18. A second rotation completed on 2026-11-22 at 11:24:48, and by 2026-11-23 11:31 every validator was
running a patched build: Chainflip states the flaw is fixed in libzmq 4.3.3 and later, and validators moved to
4.3.4.

## Fix

Chainflip fixed this in the builds it ships; the public repositories were not updated. As of 2026-12-16,
chainflip-backend on main still pins chainflip-v0.9.2+2, i.e. libzmq 4.3.2, and the last public change to that
dependency is PR #7117 (commit 8b0a00793, 2026-11-17) which only moved from tag +1 to +2 — a vendoring plus
heartbeat-hardening tag cut on 2026-11-12. The defect, the crash and any CVE identifier remain unpublished, so
no patch can be quoted here; fix.md documents the dependency history and what a maintainer should take from it.

- link the transport against libzmq >= 4.3.3 (4.3.4 in production) and treat vendor security floors as a
  release-blocking requirement, not a tag to bump quarterly;
- assume the pre-election peer is hostile: authorised validator is a governance state, not a network one;
- isolate the network-facing parser from the key material — a separate process or a memory-safe transport turns
  remote code execution into a dropped connection;
- plan for compromise, not just for detection: rotation, safe mode and nonce checks each did their job and the
  money still left.

## Timeline (UTC)

    2026-11-20 11:00:18  validator registered with 20,500 FLIP · 11:07:06 P2P identity published
    2026-11-21 06:41     122.86137042 BTC leaves the Bitcoin vault, key-path spend of two Taproot UTXOs
    2026-11-21 07:10:59  Ethereum vault drained by transferBatch (block 26,461,896), ~$4.86M at the time
    2026-11-21 07:12:59  2,909 ETH into Tornado Cash in three batches, last at 07:19:11
    2026-11-21 07:33     public flagging of the drain
    2026-11-21 08:10:12  rotation forced · 08:14:54 executed · 08:21:48 new keys
    2026-11-21 08:53:35  Ethereum key change confirms, 63 queued payouts still signed with the old key
    2026-11-21 09:14     Full Safe Mode · 10:00:11 Ethereum vault suspended by governance multisig
    2026-11-21 11:24:18  a further 10.48288011 BTC taken with the retired key · 12:37:18 attacker de-peered
    2026-11-22 11:24:48  second rotation complete
    2026-11-23 11:31     all validators on patched builds; total loss ~$12.6M
