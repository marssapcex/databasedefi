# 2026-03 — bce: BCE scheduledDestruction drain — token transfer hook burns LP reserve tokens then sync()s the pair

**Incident summary:** BCE is an ERC-20 with a deflationary "scheduled destruction" mechanism: every sell into the BCE/USDT PancakeSwap pair adds value * per * 10 / 100 BCE to a global scheduledDestruction counter (_update, sell branch). That counter is *consumed* in the ordinary-transfer branch — whenever any wallet sends any amount (even 0) to another wallet and scheduledDestruction > 0, the contract does super._update(uniswapV2Pair, address(0), scheduledDestruction) followed by IUniswapV2Pair(uniswapV2Pair).sync(). That single line burns BCE tokens straight out of the pair's balance and then re-syncs the AMM reserves to that distorted balance, destroying the BCE side of the LP without compensating the USDT side. The attacker (a permissionless EOA — no privileged role, only a flash loan) weaponizes this in three movements: (1) borrow USDT/BTCB/WBNB via Moolah flash loans and use BTCB+WBNB as Venus collateral to borrow all available vUSDT liquidity; (2) run two pair.swap() flash swaps against the BCE/USDT pair to pull out nearly all BCE, then sell 90% of that BCE back through the router — this both inflat

**Loss: ~800,000 USDT (BCE/USDT pair drained to 259,506 wei of USDT; attacker realizes ~680,000 USDT net after a 15% side payment).** Bug class: **vuln/logic/state-update · vuln/defi/fee-manipulation · vuln/logic/incorrect-order-of-operations**.

| Field | Value |
|---|---|
| Date | BSC / fork block 88,215,292 / March 2026 |
| Chain / block | BSC / fork block 88,215,292 / March 2026 |
| Vulnerable contract | BCE token — 0xcdb189D377AC1cF9D7B1D1a988f2025B99999999 |
| Attacker | 0x9f7EABD7C3538bA6B9D10Eede63712c0EccE6D69 |
| Attacker contract | 0xAF7F22831D1eC86D24be51a1760b04aD4b58e9eB |
| Attack tx | 0x85ac5d15f16d49ae08f90ab0e554ebfcb145712342c5b7704e305d602146d452 |
| Loss | ~800,000 USDT (BCE/USDT pair drained to 259,506 wei of USDT; attacker realizes ~680,000 USDT net after a 15% side payment) |
| Bug class | vuln/logic/state-update · vuln/defi/fee-manipulation · vuln/logic/incorrect-order-of-operations |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-bce_exp/bce_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-bce_exp" (rewrite)

BCE is an ERC-20 with a deflationary "scheduled destruction" mechanism: every sell into the BCE/USDT PancakeSwap pair adds value * per * 10 / 100 BCE to a global scheduledDestruction counter (_update, sell branch). That counter is *consumed* in the ordinary-transfer branch — whenever any wallet sends any amount (even 0) to another wallet and scheduledDestruction > 0, the contract does super._update(uniswapV2Pair, address(0), scheduledDestruction) followed by IUniswapV2Pair(uniswapV2Pair).sync(). That single line burns BCE tokens straight out of the pair's balance and then re-syncs the AMM reserves to that distorted balance, destroying the BCE side of the LP without compensating the USDT side. The attacker (a permissionless EOA — no privileged role, only a flash loan) weaponizes this in three movements: (1) borrow USDT/BTCB/WBNB via Moolah flash loans and use BTCB+WBNB as Venus collateral to borrow all available vUSDT liquidity; (2) run two pair.swap() flash swaps against the BCE/USDT pair to pull out nearly all BCE, then sell 90% of that BCE back through the router — this both inflat

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-bce_exp`: loss ~800,000 USDT (BCE/USDT pair drained to 259,506 wei of USDT; attacker realizes ~680,000 USDT net after a 15% side payment); date BSC / fork block 88,215,292 / March 2026.
- Registry classes: `vuln/logic/state-update · vuln/defi/fee-manipulation · vuln/logic/incorrect-order-of-operations`.
