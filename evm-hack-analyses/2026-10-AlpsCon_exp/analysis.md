# 2026-10 — AlpsCon: AlpsCon AI Trade Hub — a public Hardhat address is whitelisted, and a zero entry index pays the historical USDC index

**Incident summary:** AlpsCon's AI Trade Hub sells ALPS "service credits" and later pays USDC "service results" from a per-share index. Reward entrypoints are gated by onlyVerified, which is SwapContract.isInWhiteList. At the fork block that list still contains 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, Hardhat's default account #0. Its private key is the one Hardhat publishes. The attacker does not steal a user key. They sign an EIP-7702 authorization for that address, point it at their own code, and every hub call from it passes the whitelist. The second bug is the index. V9 _getUserLockedAmount adds the previous hub's locked balance while contributors[user].migrated is false, and _calculateUserEarningByShares multiplies that balance by stats.profitPerShare and subtracts entryProfitPerShare. A brand-new record has entryProfitPerShare == 0, so the account is paid the whole accumulated index, not the index growth since its own deposit. The PoC flash-borrows 1,027,990 USDC (18-decimal BSC USDC) from Aave V3, buys ALPS, deposits on the still-open V6 hub, calls V6.migrate() so the new credits become locked,

**Loss: On-chain net 152,295.3625 USDC to the attacker EOA (header of test/AlpsCon_exp.sol). The standalone reconstruction asserts 129,775.607409916739393535 USDC. The difference, about 22,519.75 USDC, is the V7/V8 balance the r.** Bug class: **vuln/logic/reward-calculation · vuln/access-control/broken-logic · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BNB Chain (chain id 56) / fork block 128,315,187, one block before the attack / 18 October 2026 |
| Chain / block | BNB Chain (chain id 56) / fork block 128,315,187, one block before the attack / 18 October 2026 |
| Vulnerable contract | V9 hub AiTradeHubContract 0x9B210Da482217afC24074e57f6F8337fe07F0124. Deposit hub V6 0x74F091a719FdD47A95f378C7fb5C3D18a4582405. Whitelist SwapContract 0x9be357BD175ba6b40Ac20177B237Ec6641e98851 |
| Attacker | 0x3d9DF7D20D8296286383ffe475aA7b9e548946b2 |
| Attack tx | 0x824b83f94bdc2e69b81f1cb2dfdf9d4aeed066114e3de29e3af59bd2d9355fc2 |
| Loss | On-chain net 152,295.3625 USDC to the attacker EOA (header of test/AlpsCon_exp.sol). The standalone reconstruction asserts 129,775.607409916739393535 USDC. The difference, about 22,519.75 USDC, is the V7/V8 balance the real claimServiceResults pushed straight to the EOA and that a standalone claim does not replay. The reconstructed profit is logged in output.txt:360 (Attacker USDC gain: 12977560740991… |
| Bug class | vuln/logic/reward-calculation · vuln/access-control/broken-logic · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-AlpsCon_exp/AlpsCon_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-AlpsCon_exp" (rewrite)

AlpsCon's AI Trade Hub sells ALPS "service credits" and later pays USDC "service results" from a per-share index. Reward entrypoints are gated by onlyVerified, which is SwapContract.isInWhiteList. At the fork block that list still contains 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, Hardhat's default account #0. Its private key is the one Hardhat publishes. The attacker does not steal a user key. They sign an EIP-7702 authorization for that address, point it at their own code, and every hub call from it passes the whitelist. The second bug is the index. V9 _getUserLockedAmount adds the previous hub's locked balance while contributors[user].migrated is false, and _calculateUserEarningByShares multiplies that balance by stats.profitPerShare and subtracts entryProfitPerShare. A brand-new record has entryProfitPerShare == 0, so the account is paid the whole accumulated index, not the index growth since its own deposit. The PoC flash-borrows 1,027,990 USDC (18-decimal BSC USDC) from Aave V3, buys ALPS, deposits on the still-open V6 hub, calls V6.migrate() so the new credits become locked,

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-AlpsCon_exp`: loss On-chain net 152,295.3625 USDC to the attacker EOA (header of test/AlpsCon_exp.sol). The standalone reconstruction asserts 129,775.607409916739393535 USDC. The difference, about 22,519.75 USDC, is the V7/V8 balance the real claimServiceResults pushed straight to the EOA and that a standalone claim does not replay. The reconstructed profit is logged in output.txt:360 (Attacker USDC gain: 12977560740991…; date BNB Chain (chain id 56) / fork block 128,315,187, one block before the attack / 18 October 2026.
- Registry classes: `vuln/logic/reward-calculation · vuln/access-control/broken-logic · vuln/logic/missing-check`.
