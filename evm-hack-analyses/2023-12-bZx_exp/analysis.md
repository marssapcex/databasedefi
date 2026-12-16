# 2023-12 — bZx / Fulcrum iTokens: `tokenPrice = underlyingHeld * 1e18 / totalSupply` — empty the `iYFI` pool to 0/0, mint 5 wei of shares for 5 wei YFI, **donate 19.36 YFI straight into the iToken**: price 1e18 → 3.872e36 (~3.8 billion×); 5 wei of collateral now backs loans of 38.09 WETH out of iETH + 0.2265 WBTC out of iWBTC, withdrawCollateral returns the 5 wei and burning reclaims the donation: ~208K

**Incident summary:** bZx's Fulcrum lends via **iTokens** — proxies delegating to `LoanTokenLogicWeth`/`LoanTokenLogicStandard` (`0x9712dC729916e154Daa327C36ad1b9f8E069fBA1`, Solidity v0.5.17). An iToken is priced as `tokenPrice = underlyingHeld * 1e18 / totalSupply` (LoanTokenLogicStandard.sol:848-860). When both are tiny, an attacker mints a few wei of shares, then **donates** a large amount of the underlying directly to the iToken contract: the share price explodes — in this attack from `1e18` to **`3.872e36`** (~3.8 billion×). bZx denominates loan collateral in the collateral token (here `iYFI`) and converts it through `IPriceFeeds.queryRate`, which for an iToken reads exactly that inflated `tokenPrice` — so 5 wei of `iYFI` becomes enough to collateralize an entire lending pool's reserves.

Attack (Ethereum mainnet, block **18,695,728**, **Dec 1, 2023**, txs `0x0fc5c0d41e5506fdb9434fab4815a4ff671afc834e47a533b3bed7182ece73b0` and `0xb072f2e88058c147d8ff643694b43a42e36525b7173ce1daf76e6c06170b0e77`; attacker EOA `0x5a7c7eb8d13a53d42a15d2b1d1b694ccc5141ea5`, contract `0x03b7Bb750A974e0BD34795013F66B669f4110e54`; `iYFI` `0x7F3Fe9D492A9a60aEBb06d82cBa23c6F32CAd10b`; drained pools `iETH` `0xB983E01458529665007fF7E0CDdeCDB74B967Eb6`, `iWBTC` `0x2ffa85f655752fB2aCB210287c60b9ef335f5b6E`; core `bZxProtocol` `0xD8Ee69652E4e4838f2531732a46d1f7F584F0b7f`):
1. flash-borrows ~19.36 YFI from a YFI/WETH pair;
2. burns the pre-existing **5 wei iYFI** → pool at 0 underlying / 0 shares; mints 5 wei iYFI for 5 wei YFI (price 1e18), then **donates all 19.36 YFI** into the iYFI contract → share price `3.872e36`;
3. opens loans against the overvalued 5 wei iYFI: borrowing **38.09 WETH** out of `iETH` and **0.2265 WBTC** out of `iWBTC`;
4. `withdrawCollateral` returns the 5 wei (maxDrawdown == full collateral), burns them to reclaim the donated 19.36 YFI, repays the flash loan → gross **+42.265 WETH** before repay, net **42.0272 WETH**; ~**$208K** drained across the pools.

**Loss: ~$208K.** Bug class: **empty-vault share-price inflation via direct asset donation (ERC4626-style first-depositor / rounding attack)**.

| Field | Value |
|---|---|
| Date | Dec 1, 2023 (block **18,695,728**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `iYFI` `0x7F3Fe9D492A9a60aEBb06d82cBa23c6F32CAd10b` → logic `0x9712dC72…fBA1` |
| Drained pools | `iETH` `0xB983E014…Eb6`; `iWBTC` `0x2ffa85f6…5b6E` |
| Attacker | EOA `0x5a7c7eb8…1ea5` / contract `0x03b7Bb75…0e54` |
| Attack txs | `0x0fc5c0d4…73b0`; `0xb072f2e8…0e77` |
| Loss | **~$208K (net 42.027 WETH)** |
| Bug class | Donation share-price inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *bZx_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "bZx_exp" (rewrite)

iYFI 0/0 → mint 5 wei → donate 19.36 YFI → price 3.872e36 → borrow 38.09 WETH + 0.2265 WBTC → **~$208K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-bZx_exp` forks Ethereum at block **18,695,728**:

- PoC: gross +42.265380488549705698 WETH; net **42.027208518991148756 WETH** (txs `0x0fc5c0d4…73b0`, `0xb072f2e8…0e77`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/logic/state-update`.
