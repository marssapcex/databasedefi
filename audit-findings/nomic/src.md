Nomic — vulnerable code, verbatim

Nomic is the Cosmos chain that issues nBTC against a Bitcoin reserve. Two repositories are involved:
  https://github.com/nomic-io/nomic     branch develop, head 3dccaf5d63 (2024-11-19, the last commit on the
                                        default branch; no commit fixes the bug below)
  https://github.com/nomic-io/orga      pinned by nomic's Cargo.toml at rev
                                        3b3d25ade40d81cb64f19335535e3a47bb47778f — the IBC host implementation

The exploit combined two defects:
  Bug A  the exported call ibc_deliver() hands a raw IBC message batch to Ibc::deliver(), which dispatches
         MsgTransfer straight into send_transfer() with no check that the transaction signer is the account
         named as the packet sender. The same crate does implement that check, in Ibc::raw_transfer().
  Bug B  Transfer::escrow_coins_execute() debits from_account and credits the channel escrow account through
         two independent mutable handles on the same balance map, and never checks that the two accounts
         differ. When the sender is the escrow account itself, the two writes alias: the debit and the credit
         cancel, the packet is still committed, and the counterparty chain mints a voucher against nothing.

================================================================================
1. nomic src/app.rs L651-687 — the exported call. Note the missing authorization check: the function
   deducts a fee, delivers whatever IBC messages it was given, and then forwards any incoming usat transfer
   with a memo. Its only identity input is the fee payer.
================================================================================

    #[call]
    pub fn ibc_deliver(&mut self, messages: RawIbcTx) -> Result<()> {
        self.deduct_nbtc_fee(IBC_FEE_USATS.into())?;
        let incoming_transfers = self.ibc.deliver(messages)?;

        for transfer in incoming_transfers {
            if transfer.denom.to_string() != "usat" || transfer.memo.is_empty() {
                continue;
            }

            let receiver: Address = transfer
                .receiver
                .parse()
                .map_err(|_| Error::Coins("Invalid address".to_string()))?;
            let amount = transfer.amount;

            let Ok(dest) = transfer.memo.parse::<Dest>() else {
                continue;
            };

            let coins = Coin::<Nbtc>::mint(amount);
            self.ibc.transfer_mut().burn_coins_execute(
                &receiver,
                &coins.into(),
                &"".parse().unwrap(),
            )?;

            let coins = Coin::<Nbtc>::mint(amount);
            let sender = Identity::None; // TODO
            self.bitcoin.insert_pending(dest, coins, sender)?;
        }

        Ok(())
    }

    #[call]
    pub fn declare_with_nbtc(&mut self, declaration: Declaration) -> Result<()> {

================================================================================
2. orga src/ibc/mod.rs L137-168 — Ibc::deliver() vs Ibc::raw_transfer().
   raw_transfer() contains the authorization check ("Transfers must be signed by the sender") and then calls
   deliver_message(). deliver() goes to deliver_message() directly, so anything that reaches it — including
   nomic's ibc_deliver() — skips the check entirely.
================================================================================

    ///
    /// Returns a list of incoming token transfers as a result of the execution.
    pub fn deliver(&mut self, messages: RawIbcTx) -> crate::Result<Vec<TransferInfo>> {
        let messages: IbcTx = messages.try_into()?;
        let mut incoming_transfers = vec![];
        for message in messages.0 {
            if let Some(incoming_transfer) = self.deliver_message(message)? {
                incoming_transfers.push(incoming_transfer);
            }
        }
        Ok(incoming_transfers)
    }

    /// Call for triggering a token transfer.
    #[call]
    pub fn raw_transfer(&mut self, message: TransferMessage) -> crate::Result<()> {
        let message: MsgTransfer = message.inner;
        let sender_addr: Address = message.packet_data.sender.clone().try_into()?;

        if self.signer()? != sender_addr {
            return Err(crate::Error::Ibc(
                "Transfers must be signed by the sender".into(),
            ));
        }

        self.deliver_message(IbcMessage::Ics20(message))?;

        Ok(())
    }

    /// Execute one [IbcMessage].
    ///

================================================================================
3. orga src/ibc/transfer.rs L221-243 — escrow_coins_execute(). Two entry() handles, one balance map, no
   check that from_account != escrow_address, no check that the escrow was ever funded, no event that
   distinguishes a self-transfer from a real escrow deposit.
================================================================================

    fn escrow_coins_execute(
        &mut self,
        from_account: &Self::AccountId,
        port_id: &PortId,
        channel_id: &ChannelId,
        coin: &PrefixedCoin,
        _memo: &ibc::apps::transfer::types::Memo,
    ) -> Result<(), TokenTransferError> {
        let escrow_address = self.get_escrow_account(port_id, channel_id)?;

        let denom: Denom = coin.denom.clone().try_into()?;
        let mut denom_balances = self.accounts.entry(denom)?.or_default()?;

        let amount: Amount = coin.amount.try_into()?;

        let mut from_balance = denom_balances.entry(*from_account)?.or_default()?;
        *from_balance = (*from_balance - amount).result()?;

        let mut escrow_balance = denom_balances.entry(escrow_address)?.or_default()?;
        *escrow_balance = (*escrow_balance + amount).result()?;

        Ok(())
    }

================================================================================
4. orga src/ibc/transfer.rs L135-145 — escrow_coins_validate() is a no-op, which is where a
   "from_account must not be the escrow account" rule would belong.
================================================================================

    fn escrow_coins_validate(
        &self,
        _from_account: &Self::AccountId,
        _port_id: &PortId,
        _channel_id: &ChannelId,
        _coin: &PrefixedCoin,
        _memo: &ibc::apps::transfer::types::Memo,
    ) -> Result<(), TokenTransferError> {
        Ok(())
    }

