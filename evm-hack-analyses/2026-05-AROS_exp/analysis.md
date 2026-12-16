# 2026-05 — AROS: AROS Exploit — Leaked claimSigner Key + AMM-Reserve Drain via Signed Claims

**Incident summary:** AROS is a UUPS-upgradeable ERC20 with an EIP-712 *signed claim* system. Four claim entry points (claimPrincipal, claimYield, claimLucky, claimContribution) let a user pull AROS tokens out of a configured lpPair address, provided they present a signature that recovers to the project's off-chain claimSigner (contracts_AROS.sol:801-805). The fatal combination is: 1. The claimSigner private key was leaked. The two signatures in the exploit recover to the exact on-chain claimSigner (0xa24198…). This was verified by reconstructing the EIP-712 digest and running ecrecover against the principal-claim signature — it returns 0xa24198418bf2bfe264d087b891f91cd5a1e50c1d, the configured signer. With the key, the attacker minted valid claims bound to their own address for the *next* unclaimed periods ([1,3]). 2. lpPair is the live PancakeSwap AROS/USDT pair, and the claim helper _drainFromLPTo does _transfer(lpPair, recipient, amount) (:858-865) — i.e. it moves AROS straight out of the pool's token balance to the claimant. Because the project's v2 comment says it "removed sync()" believing lpPair i

**Loss: ~$295,314 — 295,314.04 USDT drained from the AROS/USDT PancakeSwap pair (the pool's entire ~301,279 USDT of honest liquidity, net of fees/slippage).** Bug class: **vuln/access-control/secret-exposure · vuln/oracle/spot-price · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | BSC / 101,353,585 / May 2026 |
| Chain / block | BSC / 101,353,585 / May 2026 |
| Vulnerable contract | AROS (UUPS proxy) — 0xFEC7D27525cC4efDe5b785EEb5E37Df90E9cd1d5; active logic impl 0xD948279f89bd3198d9E81f4Bf3A44eA558225c68 |
| Victim / pool | AROS/USDT PancakeV2 pair — 0x3104d26Ae74B49EEc61675a873b38414329c5edd |
| Attacker | 0x6f548693937039C8C4343E01C5bd42c5986508f5 (EIP-7702-delegated to attack logic) |
| Attacker contract | 0x240F473a094096b4FB41d480Ca57a7cc22c924e5 |
| Attack tx | 0xe89fe640ec5241edfca7d8dcae77a0a4270dee15e4bbd043fc60e393aabf41e1 |
| Loss | ~$295,314 — 295,314.04 USDT drained from the AROS/USDT PancakeSwap pair (the pool's entire ~301,279 USDT of honest liquidity, net of fees/slippage) |
| Bug class | vuln/access-control/secret-exposure · vuln/oracle/spot-price · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-AROS_exp/AROS_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-AROS_exp" (rewrite)

AROS is a UUPS-upgradeable ERC20 with an EIP-712 *signed claim* system. Four claim entry points (claimPrincipal, claimYield, claimLucky, claimContribution) let a user pull AROS tokens out of a configured lpPair address, provided they present a signature that recovers to the project's off-chain claimSigner (contracts_AROS.sol:801-805). The fatal combination is: 1. The claimSigner private key was leaked. The two signatures in the exploit recover to the exact on-chain claimSigner (0xa24198…). This was verified by reconstructing the EIP-712 digest and running ecrecover against the principal-claim signature — it returns 0xa24198418bf2bfe264d087b891f91cd5a1e50c1d, the configured signer. With the key, the attacker minted valid claims bound to their own address for the *next* unclaimed periods ([1,3]). 2. lpPair is the live PancakeSwap AROS/USDT pair, and the claim helper _drainFromLPTo does _transfer(lpPair, recipient, amount) (:858-865) — i.e. it moves AROS straight out of the pool's token balance to the claimant. Because the project's v2 comment says it "removed sync()" believing lpPair i

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-AROS_exp`: loss ~$295,314 — 295,314.04 USDT drained from the AROS/USDT PancakeSwap pair (the pool's entire ~301,279 USDT of honest liquidity, net of fees/slippage); date BSC / 101,353,585 / May 2026.
- Registry classes: `vuln/access-control/secret-exposure · vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
