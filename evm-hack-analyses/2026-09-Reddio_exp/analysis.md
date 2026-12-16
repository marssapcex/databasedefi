# 2026-09 — Reddio: Reddio RedSonic Vault — permissionless registerErc20(stETH) double-counts one balance

**Incident summary:** RedSonic Vault (EIP-2535 diamond) prices rsvETH from getTotalAssetBalance, which for the Lido leg is IERC20(stETH).balanceOf(vault) — no per-share-class accounting. registerErc20(address) is permissionless (attacker contract, not owner, calls it in the trace). Registering stETH creates rsvstETH backed by that same raw balance. Flow in one Balancer flash of 1,139.6159 WETH: 1. Unwrap; registerErc20(stETH). 2. depositEth{value: 1,130.2592 ETH} — buy ~99% of rsvETH at the pre-inflation price. 3. Lido submit ~9.3566 ETH → stETH; depositErc20(stETH, ~9.3366) — inflates rsvETH's share price without minting rsvETH. 4. manualWithdraw(rsvETH, all) — redeem at the inflated rate (~1,139.51 ETH). 5. manualWithdraw(rsvstETH, all) — recover the deposited stETH. 6. Curve stETH→ETH; repay Balancer; leftover ~9.25 ETH to the EOA. Deposit/redeem/register facet 0x92ecC5DE… is unverified; names are 4-byte-directory matches for selectors in the trace (registerErc20=0xa4a3c9ef, depositEth=0x439370b1, depositErc20=0x6548b40d, manualWithdraw=0x735fd189). Verified pricing (InvestmentManagerFacet): Permission

**Loss: 9.253090281137114614 ETH (~$23K; reported ~9.25 ETH) output.txt.** Bug class: **vuln/logic/price-calculation · vuln/access-control/missing-auth · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,912,200 / 2026-09-05 |
| Chain / block | Ethereum / fork 25,912,200 / 2026-09-05 |
| Vulnerable contract | RedSonic Vault diamond 0x4315990D9eeAFFdFAfD49958b4851F203FA1126f |
| Attacker | 0x70f2333d21Ed7E7D105F6578227A9A747687982C |
| Attack tx | 0xe3cba90e865c6cba950ebce36a52607f51f1fd33cd9fb920c78803f19b57791a (block 25,912,201, contract-creation) |
| Loss | 9.253090281137114614 ETH (~$23K; reported ~9.25 ETH) output.txt |
| Bug class | vuln/logic/price-calculation · vuln/access-control/missing-auth · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-Reddio_exp/Reddio_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-Reddio_exp" (rewrite)

RedSonic Vault (EIP-2535 diamond) prices rsvETH from getTotalAssetBalance, which for the Lido leg is IERC20(stETH).balanceOf(vault) — no per-share-class accounting. registerErc20(address) is permissionless (attacker contract, not owner, calls it in the trace). Registering stETH creates rsvstETH backed by that same raw balance. Flow in one Balancer flash of 1,139.6159 WETH: 1. Unwrap; registerErc20(stETH). 2. depositEth{value: 1,130.2592 ETH} — buy ~99% of rsvETH at the pre-inflation price. 3. Lido submit ~9.3566 ETH → stETH; depositErc20(stETH, ~9.3366) — inflates rsvETH's share price without minting rsvETH. 4. manualWithdraw(rsvETH, all) — redeem at the inflated rate (~1,139.51 ETH). 5. manualWithdraw(rsvstETH, all) — recover the deposited stETH. 6. Curve stETH→ETH; repay Balancer; leftover ~9.25 ETH to the EOA. Deposit/redeem/register facet 0x92ecC5DE… is unverified; names are 4-byte-directory matches for selectors in the trace (registerErc20=0xa4a3c9ef, depositEth=0x439370b1, depositErc20=0x6548b40d, manualWithdraw=0x735fd189). Verified pricing (InvestmentManagerFacet): Permission

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-Reddio_exp`: loss 9.253090281137114614 ETH (~$23K; reported ~9.25 ETH) output.txt; date Ethereum / fork 25,912,200 / 2026-09-05.
- Registry classes: `vuln/logic/price-calculation · vuln/access-control/missing-auth · vuln/logic/missing-check`.
