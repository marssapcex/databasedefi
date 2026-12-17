Cashio — every check compared two accounts the attacker had made, and none of them anchored to the real mint

name  : Cashio ($CASH) — the `brrr` program's collateral validation, `BrrrCommon` in `programs/brrr/src/actions/mod.rs`
date  : 2022-03-23, exploit from ~08:15 UTC (08:23:26 in CertiK's reading), announced by Cashio at 09:59 UTC, mints and burns disabled the same morning; Saber paused every CASH pool by 10:12 UTC
impact: **~$52M drained (reports range $48M–$52.8M), 2,000,000,000 CASH minted against worthless collateral.** The attacker bridged out via Wormhole and swapped on Ethereum; part of the proceeds was returned to holders under $100k. As of mid-2022 roughly $25M had not come back. CASH went to zero. **No third-party audit had been done**
type  : missing root of trust in an account-validation chain. `BrrrCommon::validate()` asserted equality between five accounts — bank ↔ collateral, crate_token ↔ collateral owner, crate_mint ↔ crate_token.mint, collateral ↔ collateral.mint, collateral.mint ↔ saber_swap.arrow.mint — and never bound `bank.crate_mint` to `crate_mint`, the actual CASH mint. Every account in that chain was creatable by the attacker, so pairwise equality among them was free to satisfy. The classic framing (samczsun, the day of) is that there was no trust anchor at the bottom of the chain
src   : `cashioapp/cashio` at `a51c3c59d544a5763b64abb4a8d82c49b0abd6d0` (pre-fix) — `programs/brrr/src/actions/mod.rs` verbatim in src.md §1, the `BrrrCommon` and `SaberSwapAccounts` structs in §2; the fix commit `7df658184c` in §3
        fix: `assert_keys_eq!(self.bank.crate_mint, self.crate_mint);` added to `BrrrCommon::validate()`, plus `vipers::invariant!(false, "temporarily disabled")` at the top of `print_cash` and `burn_cash` — commit `7df658184c`, "patch", 2022-03-23. Later the same day `19a7df16e0` ("v0.2.1") shipped the disabled build. fix.md §1-§3
        PoC: no exploit code published. The attack is on-chain and public — five transaction signatures from CertiK are listed in poc.md §1, and the exploit is a sequence of ordinary instruction calls with attacker-created accounts, so §2 reconstructs it step by step against the pre-fix `validate()` with each assertion shown passing for the wrong reason

## What `print_cash` was supposed to guarantee

Mint 1 CASH per 1 unit of Saber USD LP collateral, held in a vault, with `1 CASH = 1 USD`. The program's job is to answer one question with certainty: *is the token account being deposited genuinely Saber USD LP, in the vault this crate controls, for the mint this crate issues?*

On Solana the caller supplies every account, so the answer has to be constructed from checks. Cashio's construction was a chain of `assert_keys_eq!` comparisons, and the chain is only as strong as its anchor — one comparison against a value the caller cannot fabricate. There were five comparisons and no anchor.

## The chain, pre-fix

Verbatim, `programs/brrr/src/actions/mod.rs` at `a51c3c59` (the whole file body):

    impl<'info> Validate<'info> for BrrrCommon<'info> {
        fn validate(&self) -> Result<()> {
            assert_keys_eq!(self.bank, self.collateral.bank);
            assert_keys_eq!(self.crate_token, self.crate_collateral_tokens.owner);
            assert_keys_eq!(self.crate_mint, self.crate_token.mint);
            assert_keys_eq!(self.crate_collateral_tokens.mint, self.collateral.mint);

            // saber swap
            self.saber_swap.validate()?;
            assert_keys_eq!(self.collateral.mint, self.saber_swap.arrow.mint);

            Ok(())
        }
    }

Read it as a graph. `bank` is pinned to the collateral's bank — but both were the attacker's. `crate_token` is pinned to the vault's owner, and `crate_mint` to the crate_token's mint — both attacker's. The collateral's mint is pinned to the Arrow's mint — attacker's. Every edge connects two nodes the attacker created, and no edge reaches a node Cashio created. The missing edge is the one the fix adds, `bank.crate_mint == crate_mint`, which is the only node in the list the attacker cannot mint on demand because CASH's mint is real.

The report from Ackee adds a second, related gap in the sibling validation: `SaberSwapAccounts::validate()` compared `arrow.vendor_miner.mint`, `pool_mint`, and the two reserves to each other but not to the expected pool mint, so the whole Saber leg could be fabricated too. That is consistent with the exploit — the attacker supplied fake Saber swap accounts as well.

## The exploit in one paragraph

Create a bank (permissionless, via `bankman`) for a mint you control; create a collateral; create fake Saber pool accounts for two fake tokens; mint LP tokens from the fake pool; deposit those into Arrow and mint the Arrow collateral token; then call `print_cash` with your bank, your collateral, your crate_token, **the real CASH `crate_mint` and the real vault** — every equality assertion above is satisfied because you built the accounts to satisfy it, and the mint you are credited with is real CASH. 2,000,000,000 CASH for the price of transaction fees.

## Every report agrees on the same word

CertiK: "the validation of the `Bank` account is insufficient". BlockSec: "the program fails to check the validity of the `Bank` account". Ackee: "no check to ensure that the token was indeed a Saber Arrow token". Rekt: "a fake root contract, which is never validated". The differences between the write-ups are about which link was weakest; they agree the chain had no root.

## Honest assessment

This is not a subtle bug. It is the archetype of the Solana account-model failure mode — the program is handed its own world and must verify it against something real — and it happened in a protocol that had never been audited, three months after Wormhole lost $320M to a fake-account signature check and two months after a fake-account exploit against a different Solana program. The reason it is in this corpus is not novelty; it is the cleanest possible statement of the rule: **a chain of equalities among caller-supplied accounts proves nothing. One comparison against a value the caller cannot choose proves everything.**

The aftermath is worth one line for completeness: the attacker returned funds to small holders on their own initiative and kept the rest; Cashio never recovered as a stablecoin. An unaudited stablecoin is not a stablecoin.
