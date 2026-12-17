THORChain — the two parsers, verbatim

Provenance. Everything below is quoted unmodified from the live tree of `thornode` (`v3` module path, commit of
2026-11-12, mirrored at `Tyr0dinson/thornode`, default branch `develop`; upstream is `gitlab.com/thorchain/thornode`).
That is the code as it stood three weeks before the 2026-12-11 incident — no post-incident patch is included,
because none had landed. The signer's decoding is in `go-ethereum`, which THORChain pins via
`github.com/ethereum/go-ethereum => github.com/ethereum-optimism/op-geth v1.101503.1`; those functions are quoted
from that tag.

  common/address.go                              §1 what "an address" means to the state machine
  common/address.go                              §2 what "an address on chain X" means (the EVM test)
  x/thorchain/memo/memo.go                       §3 a destination is accepted if NewAddress accepts it
  x/thorchain/memo/memo_parser.go                §4 the memo parser's address field
  x/thorchain/types/msg_swap.go                  §5 the only chain check a swap destination must pass
  bifrost/pkg/chainclients/ethereum/ethereum.go  §6 the signer converts the string to 20 bytes
  op-geth common/bytes.go, common/types.go       §7 how that conversion silently changes the value
  x/thorchain/manager_txout_current.go           §8 why an unpaid-looking outbound is paid again

================================================================================
1. common/address.go — NewAddress. Note the order: an Ethereum address is recognised only if it is *exactly*
   40 hex characters; anything shorter falls through to bech32, and the comment is explicit that bech32 "would
   succeed any string bech32 encoded". The character-class regex above it allows letters, digits, colon and
   underscore — not a length or format constraint.
================================================================================

)

var alphaNumRegex = regexp.MustCompile("^[:_A-Za-z0-9]*$")

// NewAddress create a new Address. Supports ETH/bech2/BTC/LTC/BCH/DOGE/XRP/XMR.
func NewAddress(address string) (Address, error) {
	if len(address) == 0 {
		return NoAddress, nil
	}

	if !alphaNumRegex.MatchString(address) {
		return NoAddress, fmt.Errorf("address format not supported: %s", address)
	}

	// Check is tron address
	if IsValidTRONAddress(address) {
		return Address(address), nil
	}

	if IsValidADAAddress(address) {
		return Address(address), nil
	}

	// Check is eth address
	if eth.IsHexAddress(address) {
		return Address(address), nil
	}

	// Check bech32 addresses, would succeed any string bech32 encoded (e.g. GAIA)
	_, _, err := bech32.Decode(address)
	if err == nil {
		return Address(address), nil
	}

	// Check is xrp address
	if IsValidXRPAddress(address) {
		return Address(address), nil
	}

	// Check is sol address
	if IsValidSOLAddress(address) {
		return Address(address), nil
	}

	// Check is xmr address
	if IsValidXMRAddress(address) {
		return Address(address), nil
	}

	if IsValidZECAddress(address) {
		return Address(address), nil
	}

	if IsValidSUIAddress(address) {
		return Address(address), nil
	}

	if IsValidTAOAddress(address) {
		return Address(address), nil
	}

	if IsValidDOTAddress(address) {
		return Address(address), nil
	}

	// Network-specific (with build tags) address checking.
	return newAddress(address)
}

================================================================================
2. common/address.go — IsChain, the per-chain test. For every EVM chain (Ethereum, BSC, Base, Avalanche) it is a
   length-and-prefix check: 42 characters starting with "0x". No hex validation, no parse.
================================================================================

}

// Note that this can have false positives, such as being unable to distinguish between ETH and AVAX.
func (addr Address) IsChain(chain Chain) bool {
	if chain.IsEVM() {
		addrStr := addr.String()
		return len(addrStr) == 42 && addrStr[:2] == "0x"
	}
	switch chain {

================================================================================
3. x/thorchain/memo/memo.go — FetchAddress, used when a swap memo names a destination with a keeper available.
   The first thing it does is `common.NewAddress(name)`; if that succeeds the string is the address, and nothing
   downstream ever looks at it again with the target chain's rules.
================================================================================


func FetchAddress(ctx cosmos.Context, keeper keeper.Keeper, name string, chain common.Chain) (common.Address, error) {
	// if name is an address, return as is
	addr, err := common.NewAddress(name)
	if err == nil {
		return addr, nil
	}


================================================================================
4. x/thorchain/memo/memo_parser.go — getAddress, the memo field parser. Errors are collected into the memo's error
   list, but "success" here means only "NewAddress said yes".
================================================================================


func (p *parser) getAddress(idx int, required bool, def common.Address) common.Address {
	p.incRequired(required)
	value, err := common.NewAddress(p.get(idx))
	if err != nil {
		if required || p.get(idx) != "" {
			p.addErr(fmt.Errorf("cannot parse '%s' as an Address: %w", p.get(idx), err))
		}
		return def
	}
	return value
}


================================================================================
5. x/thorchain/types/msg_swap.go — the check that is supposed to pin a destination to its chain. It delegates to
   IsChain (§2), so a 42-character string beginning "0x" passes for Ethereum even when 6 of its 40 characters are
   not hex digits at all.
================================================================================

	}
	if !m.Destination.IsNoop() && !m.Destination.IsChain(m.TargetAsset.GetChain()) {
		return cosmos.ErrUnknownRequest("swap destination address is not the same chain as the target asset")
	}
	if !m.AffiliateAddress.IsEmpty() && !m.AffiliateAddress.IsChain(common.THORChain) {

================================================================================
6. bifrost/pkg/chainclients/ethereum/ethereum.go — the signer. The destination that reaches the transaction is
   built by `ecommon.HexToAddress(tx.ToAddress.String())`: the same string, a different parser, no error channel.
================================================================================

	if err != nil {
		return nil, nil, nil, fmt.Errorf("fail to get ETH address for pub key(%s): %w", tx.VaultPubKey, err)
	}

	dest := ecommon.HexToAddress(tx.ToAddress.String())
	var data []byte


================================================================================
7. op-geth common/bytes.go and common/types.go — what HexToAddress actually does with that string: strip "0x",
   left-pad to an even length, hex-decode **ignoring the error** (decoding stops at the first non-hex character),
   then right-align into 20 bytes, zero-filling on the left.
================================================================================

// s may be prefixed with "0x".
func FromHex(s string) []byte {
	if has0xPrefix(s) {
		s = s[2:]
	}
	if len(s)%2 == 1 {
		s = "0" + s
	}
	return Hex2Bytes(s)
}

// Hex2Bytes returns the bytes represented by the hexadecimal string str.
func Hex2Bytes(str string) []byte {
	h, _ := hex.DecodeString(str)
	return h
}


// HexToAddress returns Address with byte values of s.
// If s is larger than len(h), s will be cropped from the left.
func HexToAddress(s string) Address { return BytesToAddress(FromHex(s)) }

// If b is larger than len(a), b will be cropped from the left.
func (a *Address) SetBytes(b []byte) {
	if len(b) > len(a) {
		b = b[len(b)-AddressLength:]
	}
	copy(a[AddressLength-len(b):], b)
}


================================================================================
8. x/thorchain/manager_txout_current.go — outbound items are matched and cleared by comparing the address *string*
   on the item with the address observed on chain. If the signer paid a different string than the one queued, the
   item is not matched, the outbound stays in the queue, and it is eligible to be signed again.
================================================================================

// GetOutboundItemByToAddress read all the outbound items filter by the given to address
func (tos *TxOutStorage) GetOutboundItemByToAddress(ctx cosmos.Context, to common.Address) []TxOutItem {
	filterItems := make([]TxOutItem, 0)
	items, _ := tos.GetOutboundItems(ctx)
	for _, item := range items {
		if item.ToAddress.Equals(to) {
			filterItems = append(filterItems, item)
		}
	}
	return filterItems
}

// ClearOutboundItems remove all the tx out items , mostly used for test

================================================================================
9. The defect in one paragraph
================================================================================

  Three components answer the question "is this a valid Ethereum address?" with three different parsers. The state
  machine asks `NewAddress`, which accepts anything bech32 can decode (§1); the message validator asks `IsChain`,
  which accepts 42 characters with an "0x" prefix (§2, §5); the signer asks `HexToAddress`, which decodes as many
  hex characters as it finds, ignores the failure, and pads the remainder with zeros (§6, §7). A string that is
  *not* a valid Ethereum address can therefore pass the first two and be silently turned into a different, valid
  address by the third — and because the outbound queue is keyed by the address string (§8), the payment that did
  happen does not match the withdrawal that was requested, so the request stays open.
