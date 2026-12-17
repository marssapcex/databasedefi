Injective — anyone can trade with anyone's funds: the batch message never validates market orders

name  : Injective (injective-core, exchange module v2) — folder injective
date  : reported 2025-11-30 · fixed 2025-12-03 (v1.17.1, commit 11e38de6ba) · remedy decided 2026-03-05
impact: any account's quote asset can be spent by any other user, with no permissions, no victim action and no cooperation — the victim's subaccount ID is public on chain. Reported exposure: over $500M of on-chain assets
type  : missing stateless validation — `MsgBatchUpdateOrders.ValidateBasic` validates cancel and limit orders but never the three market-order arrays, so the subaccount ownership check is skipped for them
src   : https://github.com/InjectiveFoundation/injective-core
        vulnerable: tag v1.17.0 (2025-11-11) — injective-chain/modules/exchange/types/v2/msgs.go, exchange/types/common_utils.go, exchange/keeper/general_msg_server.go (full excerpts in src.md)
        fix       : commit 11e38de6ba6aa6310b5bba55b8ca23ee07c83332 "Release of new version" (2025-12-03) = tag v1.17.1 — fix.md
        PoC       : https://github.com/injective-wall-of-shame/bug-any-account-ordering/tree/main/poc — poc.md
        report    : https://github.com/injective-wall-of-shame/bug-any-account-ordering/blob/main/report.md

## Subaccounts and the ownership check

Every Injective address owns one or more subaccounts. A subaccount ID is 32 bytes: the owner's 20-byte
Ethereum address followed by 12 bytes of nonce. Orders are placed *from* a subaccount, so the chain has to
prove that the subaccount named inside an order belongs to the signer — otherwise a user could trade with
somebody else's balance. That check is `types.CheckValidSubaccountIDOrNonce(sender, subaccountId)`
(common_utils.go L69), which compares the first 20 bytes of the ID with the sender address and returns
`ErrBadSubaccountID` on mismatch. It is reached from every order's own `ValidateBasic`:
`SpotOrder.ValidateBasic(sender)` → `OrderInfo.ValidateBasic(sender, …)` → `CheckValidSubaccountIDOrNonce`.

## The gap in `MsgBatchUpdateOrders`

`MsgBatchUpdateOrders` is the batch entry point: it cancels orders, creates limit orders and creates market
orders in one message. Its `ValidateBasic` (msgs.go L1964) walks `SpotOrdersToCancel`,
`DerivativeOrdersToCancel`, `BinaryOptionsOrdersToCancel`, `SpotOrdersToCreate`,
`DerivativeOrdersToCreate` and `BinaryOptionsOrdersToCreate`, calling each sub-order's `ValidateBasic(sender)`
— the ownership check runs for all of them. It also checks the single `msg.SubaccountId` used by the
cancel-all fields.

Three arrays are never validated at all:

- `SpotMarketOrdersToCreate`
- `DerivativeMarketOrdersToCreate`
- `BinaryOptionsMarketOrdersToCreate`

The function ends with `ensureNoDuplicateMarketOrders(sender, …)` for the derivative and binary arrays
(L2707). That helper looks like a check but is not one: it calls `GetSubaccountIDOrDeriveFromNonce`, which
for a nonce-derived ID derives it from the sender, but for a full 32-byte ID simply returns
`common.HexToHash(subaccountId)` — no comparison against the sender (common_utils.go L203). Its only job is
rejecting two orders on the same market from the same subaccount. So a market order carrying a stranger's
subaccount ID passes `ValidateBasic` unchanged.

The standalone messages do it correctly: `MsgCreateSpotMarketOrder.ValidateBasic` calls
`msg.Order.ValidateBasic(senderAddr)` (msgs.go L966). The batch path is the one that forgot.

Stateful handling does not catch it either. `GeneralMsgServer.BatchUpdateOrders` (general_msg_server.go L47)
takes `msg.Sender`, unpacks the three arrays and hands them to `ExecuteBatchUpdateOrders`, which executes
each order against the subaccount named inside it. Stateless `ValidateBasic` was the only gate.

## Attack

Permissionless token factory plus permissionless instant spot market launch turn the missing check into
theft of any balance:

1. Create a token (`MsgCreateDenom` + `MsgMint`), minting an arbitrary supply to yourself.
2. Launch a `<FAKE>/USDT` spot market (`MsgInstantSpotMarketLaunch`) — a fee in INJ, no approval, ticker and
   price tick at the attacker's choice.
3. Place a limit sell order on that market from your own subaccount: sell the worthless token at a price you
   pick, denominated in USDT.
4. Send `MsgBatchUpdateOrders` signed by yourself, with a single market buy order in
   `SpotMarketOrdersToCreate` whose `SubaccountId` is the victim's, at a price that crosses your own sell
   order. `ValidateBasic` passes because market orders are never validated; execution debits the victim's
   USDT and credits your sell order.
5. The victim is left holding the worthless token. Bridge the USDT out over the permissionless Peggo
   bridge.

The victim's subaccount ID is derivable from their public address (address + zero nonce), so no information
gathering is needed beyond reading the chain. Two or three transactions, no governance, no victim signature.

## PoC

`poc/README.md` + `poc/main.go` in poc.md, run against a local devnet built from v1.17.0 with mainnet-like
exchange params. It patches only the genesis params (listing fee, fee rates, min notional) and optionally the
post-only height check, then: genesis proposal sets USDT min notional, user1 creates and mints `FAKE`,
launches `FAKE/USDT`, sells 1,000,000,000 FAKE at 10,000 USDT, and finally submits one
`MsgBatchUpdateOrders` with `SpotMarketOrdersToCreate` pointing at user2's subaccount. Observed balances:

    user1 USDT before: 100000000000000000000000000   after: 100000010002500000000000000
    user2 USDT before: 100000000000000000000000000   after: 99999989995000000000000000

user2 paid and received only worthless FAKE; user1 received user2's USDT. Price and quantity of the forced
order are chosen by the attacker, so the loss is bounded by the victim's balance, not by the PoC's numbers.

## Fix

v1.17.1 (commit 11e38de6ba, 2025-12-03, three days after the report) adds three loops to
`MsgBatchUpdateOrders.ValidateBasic`, one per market-order array, and factors the per-order logic into
`ValidateSpotMarketOrder`, `ValidateDerivativeMarketOrder` and `ValidateBinaryOptionsMarketOrder`; the three
standalone market-order messages now call the same helpers. Each helper ends in `order.ValidateBasic(sender)`,
which reaches `CheckValidSubaccountIDOrNonce`, so a market order can no longer name a subaccount owned by
someone else. The release also ships an `app/upgrades/v1.17.1` module so live chains upgrade by governance.

## Timeline

- 2025-11-30 — report and PoC submitted through Immunefi.
- 2025-12-01 — the upgrade proposal to fix it went to an on-chain vote (proposal 601) before any reply to
  the reporter; the report was "acknowledged" the same day.
- 2025-12-03 — v1.17.1 released with the fix (commit 11e38de6ba).
- 2025-12-14 — Immunefi's SLA enforcement triggered on the unanswered report.
- 2026-02-11 — Injective confirmed the report valid.
- 2026-03-05 — a $50,000 reward was offered against a $500,000 maximum for Critical in the program; the
  reporter disputed it, no further answer, and the amount was unpaid when the write-up was published on
  2026-03-11.
