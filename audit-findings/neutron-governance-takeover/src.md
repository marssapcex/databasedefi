Neutron — the four lines that make a governance vote an admin key

There is no vulnerable contract in this folder, so "pre-fix source" means something different: the code that made the attack
*possible by design*, quoted verbatim. Two repositories, four excerpts. §1 Neutron wires the gov module as the wasm authority.
§2-§3 wasmd turns that authority into "the admin check does not apply to you". §4 the message the attacker actually sent. §5 the
governance parameters, as reported (on-chain state, not repository code).

Repo state: `neutron-org/neutron` is **archived** (last push 2026-07-14, branch `main`), which is itself part of the story — the chain
was in maintenance and the code frozen months before the attack.

================================================================================
§1  Neutron, `app/app.go` — the wasm keeper is given the gov module's address as its authority
================================================================================

    app.WasmKeeper = wasmkeeper.NewKeeper(
        appCodec,
        runtime.NewKVStoreService(keys[wasmtypes.StoreKey]),
        app.AccountKeeper,
        &app.BankKeeper,
        app.StakingKeeper,
        distributionkeeper.NewQuerier(app.DistributionKeeper), // app.DistributionKeeper
        app.RateLimitingICS4Wrapper,                           // ics4Wrapper
        app.IBCKeeper.ChannelKeeper,                           // channelKeeper
        app.IBCKeeper.ChannelKeeperV2,                         // channelKeeperV2
        app.TransferKeeper.Keeper,                             // portSource
        app.MsgServiceRouter(),                                // router
        app.GRPCQueryRouter(),                                 // grpcQueryRouter
        wasmDir,
        nodeConfig,
        wasmtypes.VMConfig{},
        append(wasmkeeper.BuiltInCapabilities(), "neutron", "cosmwasm_3_0"),
        authtypes.NewModuleAddress(govtypes.ModuleName).String(),   // ← authority
        wasmOpts...,
    )

The second-to-last argument is the keeper's **authority**. On Neutron it is the `gov` module account, i.e. the on-chain governance
system. This is the standard Cosmos SDK v0.50 wiring — every module that has an admin surface passes gov here — and it is the line
that makes the rest of this folder possible. Nothing is hidden: the whole point of the parameter is that governance is the root of
trust, and the whole of the attack is that **other people's contracts inherit that root**.

================================================================================
§2  wasmd, `x/wasm/keeper/msg_server.go` — the authority is detected, then given a different policy
================================================================================

    func (m msgServer) UpdateAdmin(ctx context.Context, msg *types.MsgUpdateAdmin) (*types.MsgUpdateAdminResponse, error) {
        ...
        policy := m.selectAuthorizationPolicy(ctx, msg.Sender)

        if err := m.keeper.setContractAdmin(ctx, contractAddr, senderAddr, newAdminAddr, policy); err != nil {
            return nil, err
        }

        return &types.MsgUpdateAdminResponse{}, nil
    }

    func (m msgServer) selectAuthorizationPolicy(ctx context.Context, actor string) types.AuthorizationPolicy {
        sdkCtx := sdk.UnwrapSDKContext(ctx)
        if sdk.ValidateAuthority(sdkCtx, m.keeper.GetAuthority(), actor) == nil {
            return newGovAuthorizationPolicy(m.keeper.propagateGovAuthorization)
        }
        if policy, ok := types.SubMsgAuthzPolicy(ctx); ok {
            return policy
        }
        return DefaultAuthorizationPolicy{}
    }

So the single question `MsgUpdateAdmin` asks before rewriting an admin is: *who is the sender, and which policy applies to them?*
If the sender is the chain's wasm authority — the gov module — the answer is `GovAuthorizationPolicy`.

================================================================================
§3  wasmd, `x/wasm/keeper/authz_policy.go` — the policy that says yes
================================================================================

    func (p DefaultAuthorizationPolicy) CanModifyContract(admin, actor sdk.AccAddress) bool {
        return admin != nil && admin.Equals(actor)
    }

    ...

    // CanCreateCode implements AuthorizationPolicy.CanCreateCode to allow gov actions. Always returns true.
    func (p GovAuthorizationPolicy) CanCreateCode(types.ChainAccessConfigs, sdk.AccAddress, types.AccessConfig) bool {
        return true
    }

    func (p GovAuthorizationPolicy) CanInstantiateContract(types.AccessConfig, sdk.AccAddress) bool {
        return true
    }

    func (p GovAuthorizationPolicy) CanModifyContract(sdk.AccAddress, sdk.AccAddress) bool {
        return true
    }

    func (p GovAuthorizationPolicy) CanModifyCodeAccessConfig(sdk.AccAddress, sdk.AccAddress, bool) bool {
        return true
    }

Read the signature of the third one: `CanModifyContract(admin, actor) bool { return true }`. It ignores **both** arguments. For
ordinary callers the rule is "the current admin must equal the sender"; for the chain's authority the rule is "yes". That is the
entire mechanism by which a token vote becomes the admin of a contract whose team, multisig and timelock were somewhere else
entirely.

The legacy proposal path says the same thing in a form that is easier to read — `proposal_handler_legacy.go`, the v1beta1 era
handler that still exists for chains running old gov:

    func handleUpdateAdminProposal(ctx sdk.Context, k types.ContractOpsKeeper, p types.UpdateAdminProposal) error {
        ...
        return k.UpdateContractAdmin(ctx, contractAddr, nil, newAdminAddr)   // ← nil: no admin
    }

    func handleMigrateProposal(ctx sdk.Context, k types.ContractOpsKeeper, p types.MigrateContractProposal) error {
        ...
        data, err := k.Migrate(ctx, contractAddr, contractAddr, p.CodeID, p.Msg)   // ← runs as the contract itself
        ...
    }

`nil` as the admin argument, and the contract passed as the actor for a migrate — governance is not "another admin", it is
**outside the admin system.**

================================================================================
§4  The message the attacker actually sent, eleven times
================================================================================

`MsgUpdateAdmin` from `wasmd/x/wasm/types/tx.pb` (JSON form, as it appears in a gov proposal's `messages` array):

    {
      "@type": "/cosmwasm.wasm.v1.MsgUpdateAdmin",
      "sender":    "neutron1dd25c4sshelrpfs0433apg24c5phrhk8l6n605",   // the proposer, as gov's message sender
      "new_admin": "neutron1dd25c4sshelrpfs0433apg24c5phrhk8l6n605",   // ...and as the new admin
      "contract":  "neutron1...<Astroport / Drop contract>"
    }

Eleven of these, in one proposal, is the payload. Then:

    MsgMigrateContract { admin, contract, code_id: 5399, msg: {"migrate_to_v2":{}} }   × 10

`code_id 5399` was uploaded ~01:18 UTC, about an hour before the vote closed — i.e. the attacker had already stored the malicious
code while the vote was still open, so execution could begin the moment the proposal passed. The migrations ran 02:38–03:04 UTC,
each followed by a call to the new code's `withdraw_all { recipient }` entry point.

================================================================================
§5  The parameters that priced the vote (reported, not repo code)
================================================================================

Governance params are chain state, not repository code, so these come from GoPlus Security and Unchained's reconstruction:

    expedited track        3-day voting period
    threshold              67%   (final tally ≈82% yes)
    deposit                1,000,000 NTRN (≈$640 at incident prices)
    expedited_min_deposit  satisfied by the proposer
    NoWithVeto             8.26M NTRN out of ~45.6M votes ≈ 18% — below the 33.4% burn threshold,
                           so the deposit was returned rather than burned

The two numbers to keep beside those: ~37.31M NTRN voted YES, of which **36.71M came from two wallets**, and the whole staked NTRN
securing the chain was worth about **$113,000** at the time. Quorum was not a barrier; it was a rounding error.

================================================================================
§6  What "no fix" means here
================================================================================

Nothing in §1-§3 was changed by this incident. `CanModifyContract(...) { return true }` is still the behaviour of wasmd, and gov is
still the wasm authority on every chain wired like Neutron. The post-incident change was at the chain level — a recovery release that
restricted governance to software upgrades and text proposals, removed the purchased stake, locked the attacker accounts and froze new
delegations (fix.md §1) — which is a policy on top of the mechanism, not a change to it. Any chain that restores ordinary governance
restores the attack.
