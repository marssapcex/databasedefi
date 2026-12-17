Chainflip — the fix

There is no public patch. Chainflip fixed the incident in validator builds that it distributes itself; the
public repositories still resolve the dependency they shipped before the exploit:

  chainflip-backend @ main, Cargo.toml L203, checked 2026-12-16:
    zmq = { git = "https://github.com/chainflip-io/rust-zmq.git", tag = "chainflip-v0.9.2+2" }
  rust-zmq @ chainflip-v0.9.2+2 = cada1fc77fbccf5acd4646e16df135aa633f5dea (2026-11-12):
    vendors zeromq-src 0.1.10+4.3.2, i.e. libzmq 4.3.2

According to Chainflip's incident reports (2026-11-23 and 2026-11-27) the flaw is corrected in libzmq 4.3.3 and
later, and validators were moved to 4.3.4. Neither that bump nor any libzmq change appears in the public tree as
of 2026-12-17, and the project has not published the defect, the crash or a CVE identifier, so the exact patch
cannot be quoted here. What follows is the verifiable history of that dependency.

================================================================================
1. The last public change to the dependency: PR #7117 -> commit 8b0a00793, 2026-11-17
   "fix: bump rust-zmq to chainflip-v0.9.2+2 (#7117) (#7119)". One tag, one line of Cargo.toml, four lines of
   Cargo.lock. (Quoted from the commit patch; the leading identifiers differ per hunk.)
================================================================================

@@ -200,7 +200,7 @@ url = { version = "2.4" }
 warp = { version = "0.4.3", features = ["server", "websocket"] }
 x25519-dalek = { version = "2.0" }
 zeroize = { version = "1.7.0" }
-zmq = { git = "https://github.com/chainflip-io/rust-zmq.git", tag = "chainflip-v0.9.2+1" }
+zmq = { git = "https://github.com/chainflip-io/rust-zmq.git", tag = "chainflip-v0.9.2+2" }
 n-functor = "0.2.1"
 
 # Subxt

================================================================================
2. What that tag actually contains
   The fork's chainflip-v0.9.2+2 tag is five commits on top of chainflip-v0.9.2+1 (3fb5e132dd), all dated
   2026-11-12 — five days before the bump, nine days before the exploit:
     - vendor zeromq-src 0.1.10+4.3.2 inside the fork, so builds no longer depend on an external crate version;
     - "fix: stop libzmq heartbeat writes after an I/O error", with tests/heartbeat_io_error.rs — the test is
       described as "heartbeat after peer hangs up with a full pipe does not abort";
     - build zmq-sys against the patched vendored tree;
     - an LGPL notice for the vendored code.
   That is build plumbing plus a heartbeat hardening, on top of libzmq 4.3.2. It is pre-4.3.3 and therefore not
   the fix Chainflip describes, which is consistent with the exploit landing four days after the bump.
================================================================================

What has to happen, and what a maintainer should copy from this incident

  - the transport must not be linked against a C library older than the vendor's own security floor; pinning by
    git tag made the build reproducible but also froze it four minor releases behind;
  - the peer path should be assumed hostile before a validator is elected, not only after: a registered peer
    with no stake in the active set triggered this, so "untrusted but not yet authorised" is the normal state of
    every connection;
  - memory-unsafe code that parses network input should not share an address space with key shares. Process
    isolation, or a memory-safe transport, would have turned remote code execution into a crashed connection;
  - rotation is not containment. The second bitcoin spend (10.48 BTC at 11:24:18) happened with a key that had
    already been ordered retired, because a rotation only re-secures future signatures;
  - an asymmetric-nonce check is a tripwire, not a defence: Bitquery caught it after the vault was empty.

Public status as of 2026-12-17

  a commit on the private release branch — "ci: exclude vendored code from licence header check (#7172)",
  476779fe7, which touches vendor/rust-zmq — shows the hardened build keeps a vendored rust-zmq inside
  chainflip-backend. No vendor/ directory exists on main (404), so that tree, and the 4.3.3/4.3.4 bump, are not
  public. Anyone rebuilding chainflip-backend from main today links libzmq 4.3.2.
