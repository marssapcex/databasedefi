ApeChain — the doubling loop, as a text simulation

**No public PoC.** Certora reproduced the exploit against pre-exploit chain state to confirm the cause and
did not publish code; ApeCoin's post-mortem describes the mechanism without artefacts; the attacker's
contracts are unverified and unpublished. Everything below is a **simulation in text** built from the
journal and account fields quoted in src.md, plus the real on-chain trace in §4, which is fact.

================================================================================
§1  The state the attack needs
================================================================================

An attacker account A holds `B` APE and delegates its yield to a contract D it controls. Delegation books
the same amount twice, with opposite signs:

    before delegation        A: Fixed = B,  Debt = 0   → balance B
                             D: Fixed = 0,  Debt = 0   → balance 0

    after A delegates to D   A: Fixed = B,  Debt = 0,  Delegate = D,  Flags = 2   → balance B
                             D: Fixed = B,  Debt = B,  Delegate = 0,  Flags = 2?  → balance 0

D is now holding A's balance as a book value with an exactly offsetting liability. Its spendable balance
is `fixed − debt = 0`. That is the design working.

`SELFDESTRUCT` on D triggers the sequence of src.md §3: flags → disabled, debt → 0 (unjournalled),
balance → 0. If the account stays dead, nobody notices. If it comes back, the liability is gone.

================================================================================
§2  One round (simulation — reconstructed, not the attacker's code)
================================================================================

    contract Child {
        // deployed by the round contract; empty on purpose
        function die() external {
            selfdestruct(payable(msg.sender));
        }
    }

    contract Round {
        function oneRound(address delegateTarget) external {
            // 1. create the child *inside this transaction* so SELFDESTRUCT is allowed to
            //    delete it (EIP-6780) and so the next round can redeploy at the same address
            Child c = new Child{salt: bytes32(uint256(1))}();

            // 2. aim the yield at it — this is the delegation that books Fixed = B, Debt = B
            //    (via ArbInfo / the yield-mode system call; shown here as one call)
            setYieldDelegate(delegateTarget, address(c));

            // 3. the child destroys itself: SetFlags(disabled); Debt := 0 (NOT journalled);
            //    SetBalance(0) (journalled)
            c.die();

            // 4. revert the whole frame. The journal unwinds what it recorded:
            //    flagChange   -> flags/fixed/shares/delegate   restored
            //    balanceChange-> fixed/shares                  restored
            //    debt         -> NOTHING TO RESTORE            stays 0
            revert("round");
        }
    }

The transaction is not "an exploit that reverts" — it is an exploit *because* it reverts. A successful
call would have left the child destroyed and its debt zero, which is consistent. Only the resurrected
account is inconsistent.

================================================================================
§3  What the journal restores, per write
================================================================================

    write in SelfDestruct              entry appended                    on revert
    ------------------------------------------------------------------------------------------
    SetFlags(YieldDisabled, nil)       flagChange{prevFlags, prevFixed,  flags/fixed/shares/
                                       prevShares, prevDelegate}         delegate restored
    data.Debt = new(uint256.Int)       — none —                          debt stays 0
    SetBalance(new(uint256.Int))       balanceChange{prevFixed,          fixed/shares restored
                                       prevShares}

    net effect after revert            Fixed = B, Shares = s, Debt = 0, Delegate = D

    balance() before the round         fixed − debt        = B − B = 0        (for D)
    balance() after the round          fixed − debt        = B − 0 = B

The attacker then withdraws B from D — it is the delegate, so the balance is genuinely spendable — and
now holds the original B plus B. One round doubles. Twenty-eight rounds multiply by `2^28`:

    1 APE × 2^28 = 268,435,456 APE

The number in the transaction is exactly `2^28`, which is the cheapest evidence that the mechanism was
"double the balance" and not "mint an arbitrary amount": the attacker's balance was whatever the loop
produced, not a figure they chose.

================================================================================
§4  The real trace (fact)
================================================================================

    18:03:34 UTC   exploit transaction, ApeChain block 56,533,726
                   1 APE → 268,435,456 APE in one transaction
                   138,000,000 APE sent out through ApeChain's LayerZero OFT in the same transaction
    18:04:59 UTC   Ethereum block 26,544,111: the APE bridge adapter withdraws 138M APE from
                   ApeCoin Staking and releases it to the attacker. The adapter is now at zero
    18:05–20:30    ~132M APE sold through DEX aggregators in 531 transfers
    20:32–20:38    proceeds consolidated: 4,431.84 ETH into 0x6a3b…6fCD in three transfers
    ~18:29:04 UTC  last block 56,535,991; sequencer stopped, outbound bridging halted

    created on ApeChain     268,435,456 APE  ≈ 26.8% of APE's 1,000,000,000 supply
    bridged and released    138,000,000 APE  ~$9.87M at 12-02 prices
                                             ($9,895,980 at Yuga's bounty price of $0.07171)
    frozen on ApeChain      ~130,438,140 APE in the attacker wallet 0x4846…3DB7
                                             wiped to zero by a governed state change at restart
    never moved             4,431.84 ETH, still at 0x6a3b…6fCD on 12-09

LayerZero's verifiers confirmed the message because the message was valid. The adapter released because
the adapter had the APE. No contract in that path — OFT, verifier, adapter, staking — has any way to ask
whether the 138M APE it was told about was ever backed. That is the peg's job, and the peg is the source
chain.

================================================================================
§5  Why 28 rounds, and what that says

`2^28` is a gas budget, not a magic number: each round is a create + destroy + delegate + revert, so the
loop stops where the transaction stops fitting. The attacker did not optimise the multiplier — they took
what one transaction could carry, bridged the part worth bridging (138M, a little over half), and left the
rest on a chain that was about to be halted.

A real PoC would need a fork of `interwoven`-style chain state — here, an ApeChain archive node at a block
before 56,533,726 — plus the ability to deploy and drive contracts against the yield precompile. We are not
building one: the chain is patched and live again, and the reconstructive work that matters (proving the
journal is incomplete) is already visible in src.md §2-§3 without executing anything.
