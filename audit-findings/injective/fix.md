Injective — the real fix
Commit: https://github.com/InjectiveFoundation/injective-core/commit/11e38de6ba6aa6310b5bba55b8ca23ee07c83332
"Release of new version" (2025-12-03) -> tag v1.17.1, with a v1.17.1 upgrade module so live chains upgrade
through governance (mainnet proposal 601, vote 2025-12-01).

It fixes exactly one thing: MsgBatchUpdateOrders.ValidateBasic now calls ValidateSpotMarketOrder /
ValidateDerivativeMarketOrder / ValidateBinaryOptionsMarketOrder over the three market-order arrays, and all
three new helpers end in order.ValidateBasic(sender) -> OrderInfo.ValidateBasic -> CheckValidSubaccountIDOrNonce.
The three standalone messages (MsgCreateSpotMarketOrder, MsgCreateDerivativeMarketOrder,
MsgCreateBinaryOptionsMarketOrder) were refactored onto the same helpers, so the post-only / conditional
logic is unchanged.

The rest of the diff (CHANGELOG, upgrade.go, app/upgrade.go, interchaintest go.mod/go.sum) is release
packaging, unrelated to the bug.
================================================================================
git show 11e38de6ba

diff --git a/CHANGELOG.md b/CHANGELOG.md
index 9e1aa096..d62ef26d 100644
--- a/CHANGELOG.md
+++ b/CHANGELOG.md
@@ -34,7 +34,7 @@ Ref: https://keepachangelog.com/en/1.1.0/
 
 # Changelog
 
-## [Unreleased]
+## [v1.17.1](https://github.com/InjectiveFoundation/injective-core/releases/tag/v1.17.1) - 2025-12-03
 
 ## [v1.17.0](https://github.com/InjectiveFoundation/injective-core/releases/tag/v1.17.0) - 2025-11-11
 
diff --git a/injective-chain/app/upgrade.go b/injective-chain/app/upgrade.go
index 925fca3e..49acda9d 100644
--- a/injective-chain/app/upgrade.go
+++ b/injective-chain/app/upgrade.go
@@ -12,23 +12,23 @@ import (
 	"github.com/cosmos/cosmos-sdk/types/module"
 
 	"github.com/InjectiveLabs/injective-core/injective-chain/app/upgrades"
-	v1dot17dot0 "github.com/InjectiveLabs/injective-core/injective-chain/app/upgrades/v1.17.0"
+	v1dot17dot1 "github.com/InjectiveLabs/injective-core/injective-chain/app/upgrades/v1.17.1"
 )
 
 var _ upgrades.InjectiveApplication = &InjectiveApp{}
 
 var upgradeNames = []string{
-	v1dot17dot0.UpgradeName,
+	v1dot17dot1.UpgradeName,
 }
 
 var upgradeSteps = map[string]UpgradeStepsFn{
-	v1dot17dot0.UpgradeName: v1dot17dot0.UpgradeSteps,
+	v1dot17dot1.UpgradeName: v1dot17dot1.UpgradeSteps,
 
 	// NOTE: use NoSteps for upgrades that don't have any migration steps
 }
 
 var storeUpgrades = map[string]storetypes.StoreUpgrades{
-	v1dot17dot0.UpgradeName: v1dot17dot0.StoreUpgrades(),
+	v1dot17dot1.UpgradeName: v1dot17dot1.StoreUpgrades(),
 }
 
 type UpgradeStepsFn func() []*upgrades.UpgradeHandlerStep
diff --git a/injective-chain/app/upgrades/v1.17.1/upgrade.go b/injective-chain/app/upgrades/v1.17.1/upgrade.go
new file mode 100644
index 0000000000000..8f776ab6
--- /dev/null
+++ b/injective-chain/app/upgrades/v1.17.1/upgrade.go
@@ -0,0 +1,25 @@
+package v1dot17dot1
+
+import (
+	storetypes "cosmossdk.io/store/types"
+
+	"github.com/InjectiveLabs/injective-core/injective-chain/app/upgrades"
+)
+
+const (
+	UpgradeName = "v1.17.1"
+)
+
+func StoreUpgrades() storetypes.StoreUpgrades {
+	return storetypes.StoreUpgrades{
+		Added:   nil,
+		Renamed: nil,
+		Deleted: nil,
+	}
+}
+
+func UpgradeSteps() []*upgrades.UpgradeHandlerStep {
+	upgradeSteps := []*upgrades.UpgradeHandlerStep{}
+
+	return upgradeSteps
+}
diff --git a/injective-chain/modules/exchange/types/v2/msgs.go b/injective-chain/modules/exchange/types/v2/msgs.go
index 1b1e8ba3..b7038a04 100644
--- a/injective-chain/modules/exchange/types/v2/msgs.go
+++ b/injective-chain/modules/exchange/types/v2/msgs.go
@@ -969,15 +969,7 @@ func (msg MsgCreateSpotMarketOrder) ValidateBasic() error {
 		return errors.Wrap(sdkerrors.ErrInvalidAddress, msg.Sender)
 	}
 
-	if msg.Order.OrderType == OrderType_BUY_PO || msg.Order.OrderType == OrderType_SELL_PO {
-		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Spot market order can't be a post only order")
-	}
-
-	if err := msg.Order.ValidateBasic(senderAddr); err != nil {
-		return err
-	}
-
-	return nil
+	return ValidateSpotMarketOrder(&msg.Order, senderAddr)
 }
 
 // GetSignBytes implements the sdk.Msg interface. It encodes the message for signing
@@ -1227,14 +1219,7 @@ func (msg MsgCreateDerivativeMarketOrder) ValidateBasic() error {
 		return errors.Wrap(sdkerrors.ErrInvalidAddress, msg.Sender)
 	}
 
-	if msg.Order.OrderType == OrderType_BUY_PO || msg.Order.OrderType == OrderType_SELL_PO {
-		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Derivative market order can't be a post only order")
-	}
-
-	if err := msg.Order.ValidateBasic(senderAddr, false); err != nil {
-		return err
-	}
-	return nil
+	return ValidateDerivativeMarketOrder(&msg.Order, senderAddr)
 }
 
 // GetSignBytes encodes the message for signing
@@ -1300,17 +1285,7 @@ func (msg MsgCreateBinaryOptionsMarketOrder) ValidateBasic() error {
 		return errors.Wrap(sdkerrors.ErrInvalidAddress, msg.Sender)
 	}
 
-	if msg.Order.OrderType == OrderType_BUY_PO || msg.Order.OrderType == OrderType_SELL_PO {
-		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "market order can't be a post only order")
-	}
-	if msg.Order.OrderType.IsConditional() {
-		return errors.Wrap(types.ErrUnrecognizedOrderType, string(msg.Order.OrderType))
-	}
-
-	if err := msg.Order.ValidateBasic(senderAddr, true); err != nil {
-		return err
-	}
-	return nil
+	return ValidateBinaryOptionsMarketOrder(&msg.Order, senderAddr)
 }
 
 // GetSignBytes encodes the message for signing
@@ -2132,6 +2107,24 @@ func (msg MsgBatchUpdateOrders) ValidateBasic() error {
 		}
 	}
 
+	for idx := range msg.SpotMarketOrdersToCreate {
+		if err := ValidateSpotMarketOrder(msg.SpotMarketOrdersToCreate[idx], sender); err != nil {
+			return err
+		}
+	}
+
+	for idx := range msg.DerivativeMarketOrdersToCreate {
+		if err := ValidateDerivativeMarketOrder(msg.DerivativeMarketOrdersToCreate[idx], sender); err != nil {
+			return err
+		}
+	}
+
+	for idx := range msg.BinaryOptionsMarketOrdersToCreate {
+		if err := ValidateBinaryOptionsMarketOrder(msg.BinaryOptionsMarketOrdersToCreate[idx], sender); err != nil {
+			return err
+		}
+	}
+
 	// Check for duplicate derivative market orders (same market and subaccount)
 	if err := ensureNoDuplicateMarketOrders(sender, msg.DerivativeMarketOrdersToCreate); err != nil {
 		return err
@@ -2723,3 +2716,30 @@ func ensureNoDuplicateMarketOrders(sender sdk.AccAddress, orders []*DerivativeOr
 	}
 	return nil
 }
+
+func ValidateSpotMarketOrder(order *SpotOrder, senderAddr sdk.AccAddress) error {
+	if order.OrderType == OrderType_BUY_PO || order.OrderType == OrderType_SELL_PO {
+		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Spot market order can't be a post only order")
+	}
+
+	return order.ValidateBasic(senderAddr)
+}
+
+func ValidateDerivativeMarketOrder(order *DerivativeOrder, senderAddr sdk.AccAddress) error {
+	if order.OrderType == OrderType_BUY_PO || order.OrderType == OrderType_SELL_PO {
+		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "Derivative market order can't be a post only order")
+	}
+
+	return order.ValidateBasic(senderAddr, false)
+}
+
+func ValidateBinaryOptionsMarketOrder(order *DerivativeOrder, senderAddr sdk.AccAddress) error {
+	if order.OrderType == OrderType_BUY_PO || order.OrderType == OrderType_SELL_PO {
+		return errors.Wrap(types.ErrInvalidOrderTypeForMessage, "market order can't be a post only order")
+	}
+	if order.OrderType.IsConditional() {
+		return errors.Wrap(types.ErrUnrecognizedOrderType, string(order.OrderType))
+	}
+
+	return order.ValidateBasic(senderAddr, true)
+}
diff --git a/interchaintest/go.mod b/interchaintest/go.mod
index 055339ba..fdcb12b3 100644
--- a/interchaintest/go.mod
+++ b/interchaintest/go.mod
@@ -377,7 +377,7 @@ replace (
 	github.com/skip-mev/block-sdk/v2 => github.com/InjectiveLabs/block-sdk/v2 v2.5.1-inj.8
 
 	// For interchaintest
-	github.com/strangelove-ventures/interchaintest/v8 => github.com/InjectiveLabs/interchaintest/v8 v8.0.1-inj.2
+	github.com/strangelove-ventures/interchaintest/v8 => github.com/InjectiveLabs/interchaintest/v8 v8.0.1-inj.3
 	github.com/syndtr/goleveldb => github.com/syndtr/goleveldb v1.0.1-0.20210819022825-2ae1ddf74ef7
 	github.com/tyler-smith/go-bip39 => github.com/InjectiveLabs/go-bip39 v1.1.0
 )
diff --git a/interchaintest/go.sum b/interchaintest/go.sum
index 31a937ba..6418562e 100644
--- a/interchaintest/go.sum
+++ b/interchaintest/go.sum
@@ -304,8 +304,8 @@ github.com/InjectiveLabs/ibc-go/modules/capability v1.0.0-inj.3 h1:cgsP+ZYcyNX8E
 github.com/InjectiveLabs/ibc-go/modules/capability v1.0.0-inj.3/go.mod h1:bB1YsA/hKL/RmgUIyFEviQo+ydpBo2q7HQmBu5C9bXA=
 github.com/InjectiveLabs/ibc-go/v8 v8.7.0-inj.3 h1:VCzrjp0aljrGWG4nrXSOmzRf4ESjaNyUOJ04RF9o85w=
 github.com/InjectiveLabs/ibc-go/v8 v8.7.0-inj.3/go.mod h1:eyFRTlvKleMvsByuRDyxBDs/CFtYA9/T1aOAZvDVsj4=
-github.com/InjectiveLabs/interchaintest/v8 v8.0.1-inj.2 h1:S+x/0zDduLVuJ6NuCLzPK6+4L+pkCVHSgu2ZOiBHrb8=
-github.com/InjectiveLabs/interchaintest/v8 v8.0.1-inj.2/go.mod h1:JcrNW6I6haJ6OC26qsXocRgWB6Y6c16RFX7gumu4O9o=
+github.com/InjectiveLabs/interchaintest/v8 v8.0.1-inj.3 h1:bNP5xY5P8motlFS7EDsXdCFb66fWixnqtQcKnISRAhc=
+github.com/InjectiveLabs/interchaintest/v8 v8.0.1-inj.3/go.mod h1:JcrNW6I6haJ6OC26qsXocRgWB6Y6c16RFX7gumu4O9o=
 github.com/InjectiveLabs/metrics v0.0.10 h1:BoOwXnCtRRIPmq06jcI20pXZYE758eusaCI5jDOoN4U=
 github.com/InjectiveLabs/metrics v0.0.10/go.mod h1:eYu++0DVUjk/jjV9WgvCo8gQU+16Yoyhp1iu+ghKNME=
 github.com/InjectiveLabs/sdk-go v1.59.0-rc4 h1:L9wWjRkb1ZzbMk7LNT+83QfQeZpVY/n0DrUshjFeySA=
