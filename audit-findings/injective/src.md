Injective — injective-core v1.17.0, vulnerable code verbatim
Source: https://github.com/InjectiveFoundation/injective-core (tag v1.17.0, released 2025-11-11)
Fixed in: v1.17.1 (commit 11e38de6ba, 2025-12-03) — see fix.md

Full path of each file inside the repo:
  injective-chain/modules/exchange/types/v2/msgs.go
  injective-chain/modules/exchange/types/common_utils.go
  injective-chain/modules/exchange/keeper/general_msg_server.go

Every block below is copied verbatim at the exact line numbers of tag v1.17.0, nothing edited.
================================================================================
msgs.go L351-455 — SpotOrder / OrderInfo / DerivativeOrder ValidateBasic (ownership check lives here)

func (m *SpotOrder) ValidateBasic(senderAddr sdk.AccAddress) error {
	if !types.IsHexHash(m.MarketId) {
		return errors.Wrap(types.ErrMarketInvalid, m.MarketId)
	}
	switch m.OrderType {
	case OrderType_BUY, OrderType_SELL, OrderType_BUY_PO, OrderType_SELL_PO, OrderType_BUY_ATOMIC, OrderType_SELL_ATOMIC:
		// do nothing
	default:
		return errors.Wrap(types.ErrUnrecognizedOrderType, string(m.OrderType))
	}

	// for legacy support purposes, allow non-conditional orders to send a 0 trigger price
	if m.TriggerPrice != nil && (m.TriggerPrice.IsNil() || m.TriggerPrice.IsNegative() || m.TriggerPrice.GT(types.MaxOrderPrice)) {
		return types.ErrInvalidTriggerPrice
	}

	if m.OrderInfo.FeeRecipient != "" {
		if err := types.ValidateAddress(m.OrderInfo.FeeRecipient); err != nil {
			return errors.Wrap(sdkerrors.ErrInvalidAddress, m.OrderInfo.FeeRecipient)
		}
	}
	return m.OrderInfo.ValidateBasic(senderAddr, false, false)
}

func (m *OrderInfo) ValidateBasic(senderAddr sdk.AccAddress, hasBinaryPriceBand, isDerivative bool) error {
	if err := types.CheckValidSubaccountIDOrNonce(senderAddr, m.SubaccountId); err != nil {
		return err
	}

	if m.Cid != "" && !types.IsValidCid(m.Cid) {
		return errors.Wrap(types.ErrInvalidCid, m.Cid)
	}

	if m.Quantity.IsNil() || m.Quantity.LTE(math.LegacyZeroDec()) || m.Quantity.GT(types.MaxOrderQuantity) {
		return errors.Wrap(types.ErrInvalidQuantity, m.Quantity.String())
	}

	if hasBinaryPriceBand {
		// o.Price.GT(types.MaxOrderPrice) is correct (as opposed to o.Price.GT(math.LegacyOneDec())), because the price here is scaled
		// and we have no idea what the scale factor of the market is here when we execute ValidateBasic(), and thus we allow
		// very high ceiling price to cover all cases
		if m.Price.IsNil() || m.Price.LT(math.LegacyZeroDec()) || m.Price.GT(types.MaxOrderPrice) {
			return errors.Wrap(types.ErrInvalidPrice, m.Price.String())
		}
	} else {
		if m.Price.IsNil() || m.Price.LTE(math.LegacyZeroDec()) || m.Price.GT(types.MaxOrderPrice) {
			return errors.Wrap(types.ErrInvalidPrice, m.Price.String())
		}
	}

	return nil
}

func (m *DerivativeOrder) ValidateBasic(senderAddr sdk.AccAddress, hasBinaryPriceBand bool) error {
	if !types.IsHexHash(m.MarketId) {
		return errors.Wrap(types.ErrMarketInvalid, m.MarketId)
	}

	switch m.OrderType {
	case OrderType_BUY,
		OrderType_SELL,
		OrderType_BUY_PO,
		OrderType_SELL_PO,
		OrderType_STOP_BUY,
		OrderType_STOP_SELL,
		OrderType_TAKE_BUY,
		OrderType_TAKE_SELL,
		OrderType_BUY_ATOMIC,
		OrderType_SELL_ATOMIC:
		// do nothing
	default:
		return errors.Wrap(types.ErrUnrecognizedOrderType, string(m.OrderType))
	}

	if m.Margin.IsNil() || m.Margin.LT(math.LegacyZeroDec()) {
		return errors.Wrap(types.ErrInsufficientMargin, m.Margin.String())
	}

	if m.Margin.GT(types.MaxOrderMargin) {
		return errors.Wrap(types.ErrTooMuchOrderMargin, m.Margin.String())
	}

	// for legacy support purposes, allow non-conditional orders to send a 0 trigger price
	if m.TriggerPrice != nil && (m.TriggerPrice.IsNil() || m.TriggerPrice.IsNegative() || m.TriggerPrice.GT(types.MaxOrderPrice)) {
		return types.ErrInvalidTriggerPrice
	}

	if m.IsConditional() && (m.TriggerPrice == nil || m.TriggerPrice.LTE(math.LegacyZeroDec())) {
		/*||!o.IsConditional() && o.TriggerPrice != nil */
		// commented out this check since FE is sending to us 0.0 trigger price for all orders
		return errors.Wrapf(
			types.ErrInvalidTriggerPrice,
			"Mismatch between triggerPrice: %v and orderType: %v, or triggerPrice is incorrect",
			m.TriggerPrice, m.OrderType,
		)
	}

	if m.OrderInfo.FeeRecipient != "" {
		_, err := sdk.AccAddressFromBech32(m.OrderInfo.FeeRecipient)
		if err != nil {
			return errors.Wrap(sdkerrors.ErrInvalidAddress, m.OrderInfo.FeeRecipient)
		}
	}
	return m.OrderInfo.ValidateBasic(senderAddr, hasBinaryPriceBand, !hasBinaryPriceBand)
}

================================================================================
msgs.go L966-984 — MsgCreateSpotMarketOrder.ValidateBasic: the standalone path DOES call Order.ValidateBasic(senderAddr)

func (msg MsgCreateSpotMarketOrder) ValidateBasic() error {
	senderAddr, err := sdk.AccAddressFromBech32(msg.Sender)
	if err != nil {
		return errors.Wrap(sdkerrors.ErrInvalidAddress, msg.Sender)
	}

	if msg.Order.OrderType == OrderType_BUY_PO || msg.Order.OrderType == OrderType_SELL_PO {
		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Spot market order can't be a post only order")
	}

	if err := msg.Order.ValidateBasic(senderAddr); err != nil {
		return err
	}

	return nil
}

================================================================================
msgs.go L1224-1239 — MsgCreateDerivativeMarketOrder.ValidateBasic

func (msg MsgCreateDerivativeMarketOrder) ValidateBasic() error {
	senderAddr, err := sdk.AccAddressFromBech32(msg.Sender)
	if err != nil {
		return errors.Wrap(sdkerrors.ErrInvalidAddress, msg.Sender)
	}

	if msg.Order.OrderType == OrderType_BUY_PO || msg.Order.OrderType == OrderType_SELL_PO {
		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Derivative market order can't be a post only order")
	}

	if err := msg.Order.ValidateBasic(senderAddr, false); err != nil {
		return err
	}
	return nil
}

================================================================================
msgs.go L1297-1318 — MsgCreateBinaryOptionsMarketOrder.ValidateBasic

func (msg MsgCreateBinaryOptionsMarketOrder) ValidateBasic() error {
	senderAddr, err := sdk.AccAddressFromBech32(msg.Sender)
	if err != nil {
		return errors.Wrap(sdkerrors.ErrInvalidAddress, msg.Sender)
	}

	if msg.Order.OrderType == OrderType_BUY_PO || msg.Order.OrderType == OrderType_SELL_PO {
		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "market order can't be a post only order")
	}
	if msg.Order.OrderType.IsConditional() {
		return errors.Wrap(types.ErrUnrecognizedOrderType, string(msg.Order.OrderType))
	}

	if err := msg.Order.ValidateBasic(senderAddr, true); err != nil {
		return err
	}
	return nil
}

================================================================================
msgs.go L1964-2164 — MsgBatchUpdateOrders.ValidateBasic: cancel + limit orders are validated, the three market-order arrays are not

func (msg MsgBatchUpdateOrders) ValidateBasic() error {
	sender, err := sdk.AccAddressFromBech32(msg.Sender)
	if err != nil {
		return errors.Wrap(sdkerrors.ErrInvalidAddress, msg.Sender)
	}

	hasCancelAllMarketId := len(msg.SpotMarketIdsToCancelAll) > 0 ||
		len(msg.DerivativeMarketIdsToCancelAll) > 0 ||
		len(msg.BinaryOptionsMarketIdsToCancelAll) > 0

	// for MsgBatchUpdateOrders, empty subaccountIDs do not count as the default subaccount
	hasSubaccountIdForCancelAll := msg.SubaccountId != ""

	if hasCancelAllMarketId && !hasSubaccountIdForCancelAll {
		return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg contains cancel all marketIDs but no subaccountID")
	}

	if hasSubaccountIdForCancelAll && !hasCancelAllMarketId {
		return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg contains subaccountID but no cancel all marketIDs")
	}

	if hasSubaccountIdForCancelAll {
		if err := types.CheckValidSubaccountIDOrNonce(sender, msg.SubaccountId); err != nil {
			return err
		}

		hasDuplicateSpotMarketIDs := types.HasDuplicatesHexHash(msg.SpotMarketIdsToCancelAll)
		if hasDuplicateSpotMarketIDs {
			return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg contains duplicate cancel all spot market ids")
		}

		hasDuplicateDerivativesMarketIDs := types.HasDuplicatesHexHash(msg.DerivativeMarketIdsToCancelAll)
		if hasDuplicateDerivativesMarketIDs {
			return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg contains duplicate cancel all derivative market ids")
		}
		hasDuplicateBinaryOptionsMarketIDs := types.HasDuplicatesHexHash(msg.BinaryOptionsMarketIdsToCancelAll)
		if hasDuplicateBinaryOptionsMarketIDs {
			return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg contains duplicate cancel all binary options market ids")
		}
	}

	if !hasSubaccountIdForCancelAll &&
		len(msg.DerivativeOrdersToCancel) == 0 &&
		len(msg.SpotOrdersToCancel) == 0 &&
		len(msg.DerivativeOrdersToCreate) == 0 &&
		len(msg.SpotOrdersToCreate) == 0 &&
		len(msg.BinaryOptionsOrdersToCreate) == 0 &&
		len(msg.BinaryOptionsOrdersToCancel) == 0 &&
		len(msg.SpotMarketOrdersToCreate) == 0 &&
		len(msg.DerivativeMarketOrdersToCreate) == 0 &&
		len(msg.BinaryOptionsMarketOrdersToCreate) == 0 {
		return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg is empty")
	}

	hasDuplicateSpotOrderToCancel := hasDuplicatesOrder(msg.SpotOrdersToCancel)
	if hasDuplicateSpotOrderToCancel {
		return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg contains duplicate spot order to cancel")
	}

	hasDuplicateDerivativeOrderToCancel := hasDuplicatesOrder(msg.DerivativeOrdersToCancel)
	if hasDuplicateDerivativeOrderToCancel {
		return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg contains duplicate derivative order to cancel")
	}

	hasDuplicateBinaryOptionsOrderToCancel := hasDuplicatesOrder(msg.BinaryOptionsOrdersToCancel)
	if hasDuplicateBinaryOptionsOrderToCancel {
		return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "msg contains duplicate binary options order to cancel")
	}

	if len(msg.SpotMarketIdsToCancelAll) > 0 && len(msg.SpotOrdersToCancel) > 0 {
		seen := make(map[common.Hash]struct{})
		for _, marketID := range msg.SpotMarketIdsToCancelAll {
			if !types.IsHexHash(marketID) {
				return errors.Wrap(types.ErrMarketInvalid, marketID)
			}
			seen[common.HexToHash(marketID)] = struct{}{}
		}

		for idx := range msg.SpotOrdersToCancel {
			if _, ok := seen[common.HexToHash(msg.SpotOrdersToCancel[idx].MarketId)]; ok {
				return errors.Wrap(
					types.ErrInvalidBatchMsgUpdate,
					"msg contains order to cancel in a spot market that is also in cancel all",
				)
			}
		}
	}

	if len(msg.DerivativeMarketIdsToCancelAll) > 0 && len(msg.DerivativeOrdersToCancel) > 0 {
		seen := make(map[common.Hash]struct{})
		for _, marketID := range msg.DerivativeMarketIdsToCancelAll {
			if !types.IsHexHash(marketID) {
				return errors.Wrap(types.ErrMarketInvalid, marketID)
			}
			seen[common.HexToHash(marketID)] = struct{}{}
		}

		for idx := range msg.DerivativeOrdersToCancel {
			if _, ok := seen[common.HexToHash(msg.DerivativeOrdersToCancel[idx].MarketId)]; ok {
				return errors.Wrap(
					types.ErrInvalidBatchMsgUpdate,
					"msg contains order to cancel in a derivative market that is also in cancel all",
				)
			}
		}
	}

	if len(msg.BinaryOptionsMarketIdsToCancelAll) > 0 && len(msg.BinaryOptionsOrdersToCancel) > 0 {
		seen := make(map[common.Hash]struct{})
		for _, marketID := range msg.BinaryOptionsMarketIdsToCancelAll {
			if !types.IsHexHash(marketID) {
				return errors.Wrap(types.ErrMarketInvalid, marketID)
			}
			seen[common.HexToHash(marketID)] = struct{}{}
		}

		for idx := range msg.BinaryOptionsOrdersToCancel {
			if _, ok := seen[common.HexToHash(msg.BinaryOptionsOrdersToCancel[idx].MarketId)]; ok {
				return errors.Wrap(
					types.ErrInvalidBatchMsgUpdate,
					"msg contains order to cancel in a binary options market that is also in cancel all",
				)
			}
		}
	}

	for idx := range msg.SpotOrdersToCancel {
		if err := msg.SpotOrdersToCancel[idx].ValidateBasic(sender); err != nil {
			return err
		}
	}

	for idx := range msg.DerivativeOrdersToCancel {
		if err := msg.DerivativeOrdersToCancel[idx].ValidateBasic(sender); err != nil {
			return err
		}
	}
	for idx := range msg.BinaryOptionsOrdersToCancel {
		if err := msg.BinaryOptionsOrdersToCancel[idx].ValidateBasic(sender); err != nil {
			return err
		}
	}

	for idx := range msg.SpotOrdersToCreate {
		if err := msg.SpotOrdersToCreate[idx].ValidateBasic(sender); err != nil {
			return err
		}
		if msg.SpotOrdersToCreate[idx].OrderType.IsAtomic() {
			// must be checked separately as type is SpotOrder, so it won't check for atomic orders properly
			return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Spot limit orders can't be atomic orders")
		}
	}

	for idx := range msg.DerivativeOrdersToCreate {
		if err := msg.DerivativeOrdersToCreate[idx].ValidateBasic(sender, false); err != nil {
			return err
		}
		if msg.DerivativeOrdersToCreate[idx].OrderType.IsAtomic() {
			return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Derivative limit orders can't be atomic orders")
		}
	}

	for idx := range msg.BinaryOptionsOrdersToCreate {
		if err := msg.BinaryOptionsOrdersToCreate[idx].ValidateBasic(sender, true); err != nil {
			return err
		}
		if msg.BinaryOptionsOrdersToCreate[idx].OrderType.IsAtomic() {
			return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Binary limit orders can't be atomic orders")
		}
	}

	// Check for duplicate derivative market orders (same market and subaccount)
	if err := ensureNoDuplicateMarketOrders(sender, msg.DerivativeMarketOrdersToCreate); err != nil {
		return err
	}

	// Check for duplicate binary options market orders (same market and subaccount)
	return ensureNoDuplicateMarketOrders(sender, msg.BinaryOptionsMarketOrdersToCreate)
}

================================================================================
msgs.go L2707-2725 — ensureNoDuplicateMarketOrders: the only thing that touches the market orders, and it never compares the owner

// ensureNoDuplicateMarketOrders checks if there are duplicate market orders for the same market and subaccount combination
func ensureNoDuplicateMarketOrders(sender sdk.AccAddress, orders []*DerivativeOrder) error {
	seen := make(map[string]struct{})
	for _, order := range orders {
		// Normalize the subaccount ID (converts both full subaccount ID and subaccount index to full subaccount ID)
		normalizedSubaccountID, err := types.GetSubaccountIDOrDeriveFromNonce(sender, order.OrderInfo.SubaccountId)
		if err != nil {
			return errors.Wrap(types.ErrBadSubaccountID, order.OrderInfo.SubaccountId)
		}

		// Create a unique key combining market ID and normalized subaccount ID
		key := order.MarketId + ":" + normalizedSubaccountID.Hex()
		if _, exists := seen[key]; exists {
			return errors.Wrap(types.ErrInvalidBatchMsgUpdate, "duplicate market orders for the same market and subaccount")
		}
		seen[key] = struct{}{}
	}
	return nil
}

================================================================================
types/common_utils.go L69-102 — CheckValidSubaccountIDOrNonce / IsValidSubaccountID: the ownership check that the batch path skips

// CheckValidSubaccountIDOrNonce checks that either 1) the subaccountId is well-formatted subaccount nonce or
// 2) the normal subaccountId is a valid subaccount ID and the sender is the owner of the subaccount
func CheckValidSubaccountIDOrNonce(sender sdk.AccAddress, subaccountId string) error {
	if IsNonceDerivedSubaccountID(subaccountId) {
		if _, err := GetNonceDerivedSubaccountID(sender, subaccountId); err != nil {
			return errors.Wrap(ErrBadSubaccountID, subaccountId)
		}
		return nil
	}

	subaccountAddress, ok := IsValidSubaccountID(subaccountId)
	if !ok {
		return errors.Wrap(ErrBadSubaccountID, subaccountId)
	}

	if !bytes.Equal(subaccountAddress.Bytes(), sender.Bytes()) {
		return errors.Wrap(ErrBadSubaccountID, subaccountId)
	}
	return nil
}

func IsValidSubaccountID(subaccountID string) (*common.Address, bool) {
	if !IsHexHash(subaccountID) {
		return nil, false
	}
	subaccountIdBytes := common.FromHex(subaccountID)
	addressBytes := subaccountIdBytes[:common.AddressLength]
	address := common.BytesToAddress(addressBytes)
	return &address, true
}

func IsValidOrderHash(orderHash string) bool {
	return IsHexHash(orderHash)
}

================================================================================
types/common_utils.go L203-213 — GetSubaccountIDOrDeriveFromNonce: takes any full 32-byte hex id as-is, no owner comparison

func GetSubaccountIDOrDeriveFromNonce(sender sdk.AccAddress, subaccountId string) (common.Hash, error) {
	if IsNonceDerivedSubaccountID(subaccountId) {
		return GetNonceDerivedSubaccountID(sender, subaccountId)
	}

	if !IsHexHash(subaccountId) {
		return common.Hash{}, errors.Wrap(ErrBadSubaccountID, subaccountId)
	}

	return common.HexToHash(subaccountId), nil
}

================================================================================
keeper/general_msg_server.go L47-82 — the stateful handler forwards the three unvalidated arrays straight to ExecuteBatchUpdateOrders

func (k GeneralMsgServer) BatchUpdateOrders(
	goCtx context.Context,
	msg *v2.MsgBatchUpdateOrders,
) (*v2.MsgBatchUpdateOrdersResponse, error) {
	goCtx, doneFn := metrics.ReportFuncCallAndTimingCtx(goCtx, k.svcTags)
	defer doneFn()

	ctx := sdk.UnwrapSDKContext(goCtx)
	if k.IsFixedGasEnabled() {
		return k.FixedGasBatchUpdateOrders(ctx, msg)
	}

	sender, _ := sdk.AccAddressFromBech32(msg.Sender)

	return k.ExecuteBatchUpdateOrders(
		ctx,
		sender,
		msg.SubaccountId,
		msg.SpotMarketIdsToCancelAll,
		msg.DerivativeMarketIdsToCancelAll,
		msg.BinaryOptionsMarketIdsToCancelAll,
		msg.SpotOrdersToCancel,
		msg.DerivativeOrdersToCancel,
		msg.BinaryOptionsOrdersToCancel,
		msg.SpotOrdersToCreate,
		msg.DerivativeOrdersToCreate,
		msg.BinaryOptionsOrdersToCreate,
		msg.SpotMarketOrdersToCreate,
		msg.DerivativeMarketOrdersToCreate,
		msg.BinaryOptionsMarketOrdersToCreate,
	)
}

