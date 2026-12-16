# 2026-08 — UnistreetsLaunchpadFactory: Unistreets LaunchpadFactoryAuto — Arbitrary Calldata Injection → V4 LP Burn (2-tx, 2-victim confused deputy)

**Incident summary:** LaunchpadFactoryAuto is the ERC-721 owner of the Uniswap v4 liquidity position minted for every token it launches. Its launch() function takes a caller-controlled modifyCalldata blob and hands it to PositionManager.multicall() as the factory. There is no allowlist on what that blob may do. The attacker passes setApprovalForAll(exploit, true), so the factory grants the exploit contract operator rights over all of its positions — including every legitimate user's launch LP. The exploit then burns those positions (modifyLiquidities → BURN_POSITION + TAKE_PAIR) and sweeps the freed USDC/WETH/memecoins to the attacker. The attacker never put a single one of their own tokens at risk — one decoy launch is enough to unlock the whole custody set. contracts/LaunchpadFactoryAuto.sol, function launch(): Three facts combine into a critical confused-deputy: 1. The factory holds the asset. launch() mints the concentrated-liquidity position to address(this) (L114–L121), so LaunchpadFactoryAuto is the ERC-721 owner of every launch's LP NFT. Positions from *all* prior legitimate launches sit on the sa

**Loss: ~$17.7K — 17,743.907229 USDC + ~0.007209570881911319 WETH (+ seven illiquid launch memecoins).** Bug class: **vuln/access-control/missing-auth · vuln/logic/arbitrary-call · vuln/logic/confused-deputy**.

| Field | Value |
|---|---|
| Date | 2026-08-07 (Ethereum) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Unistreets (@unistreetsx) — one-tx memecoin launchpad, LaunchpadFactoryAuto |
| Victim / pool | 0xFB60CD0B…d825 — held 15 positions before the attack |
| Attacker | 0xc94e23C5…5076 |
| Attack tx | 0x9583e95d…6d14 (block 25692311) — burned 7 factory positions |
| Loss | ~$17.7K — 17,743.907229 USDC + ~0.007209570881911319 WETH (+ seven illiquid launch memecoins) |
| Bug class | vuln/access-control/missing-auth · vuln/logic/arbitrary-call · vuln/logic/confused-deputy |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-UnistreetsLaunchpadFactory_exp/UnistreetsLaunchpadFactory_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-UnistreetsLaunchpadFactory_exp" (rewrite)

LaunchpadFactoryAuto is the ERC-721 owner of the Uniswap v4 liquidity position minted for every token it launches. Its launch() function takes a caller-controlled modifyCalldata blob and hands it to PositionManager.multicall() as the factory. There is no allowlist on what that blob may do. The attacker passes setApprovalForAll(exploit, true), so the factory grants the exploit contract operator rights over all of its positions — including every legitimate user's launch LP. The exploit then burns those positions (modifyLiquidities → BURN_POSITION + TAKE_PAIR) and sweeps the freed USDC/WETH/memecoins to the attacker. The attacker never put a single one of their own tokens at risk — one decoy launch is enough to unlock the whole custody set. contracts/LaunchpadFactoryAuto.sol, function launch(): Three facts combine into a critical confused-deputy: 1. The factory holds the asset. launch() mints the concentrated-liquidity position to address(this) (L114–L121), so LaunchpadFactoryAuto is the ERC-721 owner of every launch's LP NFT. Positions from *all* prior legitimate launches sit on the sa

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-UnistreetsLaunchpadFactory_exp`: loss ~$17.7K — 17,743.907229 USDC + ~0.007209570881911319 WETH (+ seven illiquid launch memecoins); date Ethereum mainnet.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/arbitrary-call · vuln/logic/confused-deputy`.
