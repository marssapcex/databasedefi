# 2026-06 — ATM_LP_Burn: ATM LP-Burn Exploit — Misplaced LP Tokens Are Burn-Redeemable by Anyone via PancakeV2 burn()

**Incident summary:** 1. The ATM/WBNB pair is a stock PancakeSwap V2 pair (PancakePair, Solidity 0.5.16). Its burn(address to) function redeems liquidity equal to balanceOf[address(this)] — i.e. whatever LP tokens the pair contract itself happens to hold (PancakePair.sol#L427-L449). 2. The victim 0xBE8351… added WBNB/ATM liquidity (minting LP to themselves), then — in a separate transaction (0x5c27edc3…) — transferred the LP tokens to the pair address itself instead of to a wallet or a router. Pancake LP is a normal ERC-20: the transfer simply credited balanceOf[pair] += 400,498 LP. 3. PancakeV2's design assumes burn() is only ever entered *after* a router has just moved LP into the pair within the same transaction (the router pulls the user's LP, sends it to the pair, then calls burn). It has no notion of "whose" LP this is — it pays the underlying to the to argument the caller supplies. So once LP is resting in the pair, anyone can call burn(theirOwnAddress) and walk away with the underlying. 4. A searcher bot did exactly that. In one transaction the attacker contract called pair.burn(attackerContract),

**Loss: 1,603.99 WBNB redeemed out of the ATM/WBNB pair (~$1.6M-class drain of the pool's WBNB side + 100,000,000 ATM); the attacker kept ~32.08 WBNB net and forwarded ~1,571.9 WBNB to the block builder as a native-BNB bribe.** Bug class: **vuln/access-control/missing-auth · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork block 105,692,847 / June 2026 |
| Chain / block | BSC (chainId 56) / fork block 105,692,847 / June 2026 |
| Vulnerable contract | PancakePair (ATM/WBNB) — 0x9753A64fB7C233Fdc43f04daB9CcA88e1e229eBA |
| Victim / pool | LP owner 0xBE8351C14e5108A57A545DFA8669Fa31aA6aDC68 — added liquidity, then mistakenly transferred the LP to the pair |
| Attacker | 0x0EB4075C87cCD23a7AE1E00D77B043e4e8cC5894 |
| Attacker contract | 0x48b549e6b551c151bd392bb9acab1f88263adf48 (on-chain); re-deployed in the PoC at 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f |
| Attack tx | 0x4e9f3dc3ce3c0a6aa19dae0f1384ff46e801b433b7e3bc4c780de486db6c950a |
| Loss | 1,603.99 WBNB redeemed out of the ATM/WBNB pair (~$1.6M-class drain of the pool's WBNB side + 100,000,000 ATM); the attacker kept ~32.08 WBNB net and forwarded ~1,571.9 WBNB to the block builder as a native-BNB bribe |
| Bug class | vuln/access-control/missing-auth · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-ATM_LP_Burn_exp/ATM_LP_Burn_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-ATM_LP_Burn_exp" (rewrite)

1. The ATM/WBNB pair is a stock PancakeSwap V2 pair (PancakePair, Solidity 0.5.16). Its burn(address to) function redeems liquidity equal to balanceOf[address(this)] — i.e. whatever LP tokens the pair contract itself happens to hold (PancakePair.sol#L427-L449). 2. The victim 0xBE8351… added WBNB/ATM liquidity (minting LP to themselves), then — in a separate transaction (0x5c27edc3…) — transferred the LP tokens to the pair address itself instead of to a wallet or a router. Pancake LP is a normal ERC-20: the transfer simply credited balanceOf[pair] += 400,498 LP. 3. PancakeV2's design assumes burn() is only ever entered *after* a router has just moved LP into the pair within the same transaction (the router pulls the user's LP, sends it to the pair, then calls burn). It has no notion of "whose" LP this is — it pays the underlying to the to argument the caller supplies. So once LP is resting in the pair, anyone can call burn(theirOwnAddress) and walk away with the underlying. 4. A searcher bot did exactly that. In one transaction the attacker contract called pair.burn(attackerContract),

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-ATM_LP_Burn_exp`: loss 1,603.99 WBNB redeemed out of the ATM/WBNB pair (~$1.6M-class drain of the pool's WBNB side + 100,000,000 ATM); the attacker kept ~32.08 WBNB net and forwarded ~1,571.9 WBNB to the block builder as a native-BNB bribe; date BSC (chainId 56) / fork block 105,692,847 / June 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/missing-check`.
