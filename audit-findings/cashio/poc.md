Cashio — the five steps, and which assertion passes for the wrong reason at each one

The exploit is public: it is a handful of ordinary instructions on Solana mainnet, and the accounts are visible.
§1 the transactions as catalogued by CertiK, §2 the steps with the pre-fix validation checked at each one, §3 the
numbers, §4 what is reconstructed rather than replayed. No exploit code of the attacker's was published, and none
is needed — every call below is a normal `print_cash` / Arrow / Saber interaction.

================================================================================
§1  The transactions
================================================================================

CertiK's incident analysis lists five, in order:

    create fake pool          2X1TKidhbocN5HRLVWRUk8W1YSQH9b6VH7biAm1ad5jwTZNrPSxajz2cyorrvqtUbWUAmCb52Yqk8VxYF2P6H5tP
    init arrow account        9Qw5uU4dq5Gn9RnnjbFtyeK4EZ5DAQsKNxq88sSRhTN96YmVrARuNTV7gAG2FWxqyY5AWY7yzNTmk2viJG6AAkq
    mint fake collateral      fad83BqAwEXGGyqY6FEGdgptUXt6YVowa6vmaCbfP9NEY7dRoBUAJ6TDsj1L5mK8rXKJ3LPZPPnQqGMuPVYxDNN
    print CASH               4fgL8D6QXKH1q3Gt9GPzeRDpTgq4cE5hxf1hNDUWrJVUe4qDJ1xmUZE7KJWDANT99jD8UvwNeBb1imvujz3Pz2K5
    swap CASH → USDC/UST     3qeUYN3sjxxhZFTEGoDYEe4YNwqqQH8tpaa4UGdAqfVNWautK9fQ5JRoo4W1YKZ6ouVkk3sC51WQiwmxbpuinXm3

Attacker: `6D7fgzpPZXtDB6Zqg3xRwfbohzerbytB2U5pFchnVuzw`; on Ethereum `0x86766247ba3405c5f15f06b895294200809e9cfb`.
Fake LP mint produced by the fake pool: `GoSK6XvdKquQwVYokYz8sKhFgkJAYwjq4i8ttjeukBmp`. The Arrow collateral token
credited from it: `GCnK63zpqfGwpmikGBWRSMJLGLW8dsW97N4VAXKaUSSC`. The real CASH mint:
`CASHVDm2wsJXfhj6VWxb7GiMdoLc17Du7paH4bNr5woT`.

================================================================================
§2  Step by step, with the validation traced
================================================================================

**Step 1 — two tokens and a pool that exist only to produce an LP mint.**
Mint two SPL tokens the attacker controls (`6fm1z…` and `55q4h7…` per CertiK), create a Saber pool for that pair,
deposit trivially, receive the pool's LP mint `GoSK6…`. The LP tokens are worth nothing because the pool's
reserves are worth nothing. Nothing in this step touches Cashio.

**Step 2 — an Arrow account the attacker owns.**
`init_arrow_vendor_miner()` on the Arrow program, with the fake LP mint as the vendor mint. Arrow is permissionless
here: the vendor miner is keyed to the mint the caller names.

**Step 3 — deposit the fake LP, get the Arrow collateral token.**
`deposit_vendor()` with 2,000,000,000 fake LP units → 2,000,000,000 units of `GCnK…`, the Arrow collateral token
for *that* vendor miner. Still nothing from Cashio. What the attacker now holds is an enormous balance of a token
that Cashio will accept as collateral if the accounts line up.

**Step 4 — `print_cash` with the real CASH mint and the real crate vault.**
This is the only transaction that matters. The instruction's `BrrrCommon` validation, line by line, pre-fix:

    assert_keys_eq!(self.bank, self.collateral.bank);
        the caller supplies a bank it created for the fake LP mint, and a collateral recording
        that same bank — passes, because both are the attacker's

    assert_keys_eq!(self.crate_token, self.crate_collateral_tokens.owner);
        the crate_token and the collateral vault are both supplied by the caller; the attack used the
        genuine crate_token for the genuine CASH crate and its genuine vault — passes

    assert_keys_eq!(self.crate_mint, self.crate_token.mint);
        the genuine CASH mint and the genuine crate_token's mint — passes

    assert_keys_eq!(self.crate_collateral_tokens.mint, self.collateral.mint);
        the genuine vault's mint (the Saber USD LP mint) and the collateral's mint, which the attacker
        set to the same value — passes

    self.saber_swap.validate()?;                       (see src.md §4)
        equalities among Saber accounts the attacker supplied — passes

    assert_keys_eq!(self.collateral.mint, self.saber_swap.arrow.mint);
        the Arrow account is the attacker's, and the attacker made the collateral say the same thing — passes

Then the missing check, the one that was not there:

    assert_keys_eq!(self.bank.crate_mint, self.crate_mint);
        NOT PRESENT pre-fix. Had it been, the fake bank (crate_mint = the fake LP's crate) would not have
        matched the real CASH mint, and the instruction would have failed here.

`print_cash` then transfers whatever `depositor_source` holds (worthless Arrow collateral) into the vault and
mints CASH 1:1 against the deposit amount to `mint_destination`. 2,000,000,000 CASH.

**Step 5 — sell it.**
Part of the CASH was burned for Saber CASH/USDC and CASH/UST LP and redeemed; the rest was swapped directly on
Saber. Reported output: 10.8M UST + 16.4M USDC from the burn leg, 8.6M UST + 17M USDC from the swap leg — the
attacker's own numbers, from Rekt's reconstruction. Proceeds went through Wormhole to Ethereum and were swapped
for ETH via Paraswap and Curve.

================================================================================
§3  The numbers
================================================================================

    CASH minted                2,000,000,000 (against collateral worth zero)
    value extracted            ~$52M (CertiK $52.8M; Rekt $48M in ETH terms at the time)
    returned to small holders  by the attacker's own choice; addresses under $100k were repaid
    unrecovered                ~$25M as of June 2022
    CASH price                 $1 → ~0 within the hour; Saber paused every CASH pool at 09:57-10:12 UTC

================================================================================
§4  Reconstructed vs replayed
================================================================================

    verified from source      the validation function (src.md §1) and the fix (src.md §3)
    verified from reporting   the five transaction signatures, the account addresses, the amounts, the timeline
    reconstructed here        the mapping from each assertion to "why it passed", and the account roles in step 4 —
                              this is an interpretation of the pre-fix code plus the transaction catalogue, not a
                              transaction replay (no Solana node in this workspace, and replaying 2022 accounts
                              needs historical state)

The reconstruction is checkable by anyone with a pre-fix build: feed `print_cash` the accounts described and the
only assertion that could stop it is the one the patch added.
