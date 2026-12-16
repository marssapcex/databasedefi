# 2026-08 — TermFinanceGovernanceTakeover: Term Finance Governance Takeover — Thin gtmvETH Majority → Zero Delay Cooldown → Yearn Vault Drain

**Incident summary:** Term Finance parked ETH in a Yearn V3 ETH Meta Vault, administered by a Gnosis Safe sitting behind a Zodiac Delay module (txCooldown = 608,400 seconds ≈ 7 days). DAO governance could change that Delay. Vote power is gtmvETH, a wrap of Yearn tmvETH vault shares. Almost nobody wrapped: totalSupply ≈ 0.535. The attacker spent ~0.5 ETH for ~0.485 tmvETH, wrapped it, and held ~90% of voting power. They proposed on 2026-08-17, voted, then six days later called executeProposal(): 1. Zero the timelock — Delay.setTxCooldown(0) then setTxExpiration(0) (output.txt:427, output.txt:437). Storage slot 105: 608400 → 0. 2. Install a backdoor — Delay.enableModule(0x0ae12AF3…) (output.txt:448). 3. Unwind every strategy — Delay execTransactionFromModule + immediate executeNextTx (legal now that cooldown is 0) calls Yearn update_debt(strategy, 0) against Aave stataWETH and Morpho positions, then add_strategy + update_max_debt + update_debt(max) on a Fixed Recipient WETH Exit Strategy. 4. Walk away with WETH — the exit strategy transfers 2,841.743517563533112109 WETH to the attacker EOA (output.txt:1435,

**Loss: ~$8.5M — this PoC reproduces 2,841.743517563533112109 WETH (~$6.86M at ~$2,414/ETH). A second executor later drained ~1.68M USDC. Live tx #1 credited 2,841.743535791961701401 WETH (one extra block of Aave/Morpho yield)..** Bug class: **vuln/governance/proposal-manipulation · vuln/governance/timelock-bypass · vuln/access-control/centralization**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chainId 1) / fork block 25,816,048 (pre-tx #1) / 23 Aug 2026 |
| Chain / block | Ethereum mainnet (chainId 1) / fork block 25,816,048 (pre-tx #1) / 23 Aug 2026 |
| Vulnerable contract | Zodiac Delay (clone) 0x35C99CF4…9e33 → master 0xd54895B1…1BED6; Yearn V3 ETH Meta Vault 0x26fCb50e…7Db2; protocol Safe 0x46DA347d…8613 |
| Victim / pool | gtmvETH — GovernanceWrappedERC20 of tmvETH vault shares (~0.535 total supply) |
| Attacker | 0xa908b347…612B |
| Attack tx | 0xd354a15b…4129 — executeProposal(), block 25816049 (2026-08-23) |
| Loss | ~$8.5M — this PoC reproduces 2,841.743517563533112109 WETH (~$6.86M at ~$2,414/ETH). A second executor later drained ~1.68M USDC. Live tx #1 credited 2,841.743535791961701401 WETH (one extra block of Aave/Morpho yield). |
| Bug class | vuln/governance/proposal-manipulation · vuln/governance/timelock-bypass · vuln/access-control/centralization |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-TermFinanceGovernanceTakeover_exp/TermFinanceGovernanceTakeover_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-TermFinanceGovernanceTakeover_exp" (rewrite)

Term Finance parked ETH in a Yearn V3 ETH Meta Vault, administered by a Gnosis Safe sitting behind a Zodiac Delay module (txCooldown = 608,400 seconds ≈ 7 days). DAO governance could change that Delay. Vote power is gtmvETH, a wrap of Yearn tmvETH vault shares. Almost nobody wrapped: totalSupply ≈ 0.535. The attacker spent ~0.5 ETH for ~0.485 tmvETH, wrapped it, and held ~90% of voting power. They proposed on 2026-08-17, voted, then six days later called executeProposal(): 1. Zero the timelock — Delay.setTxCooldown(0) then setTxExpiration(0) (output.txt:427, output.txt:437). Storage slot 105: 608400 → 0. 2. Install a backdoor — Delay.enableModule(0x0ae12AF3…) (output.txt:448). 3. Unwind every strategy — Delay execTransactionFromModule + immediate executeNextTx (legal now that cooldown is 0) calls Yearn update_debt(strategy, 0) against Aave stataWETH and Morpho positions, then add_strategy + update_max_debt + update_debt(max) on a Fixed Recipient WETH Exit Strategy. 4. Walk away with WETH — the exit strategy transfers 2,841.743517563533112109 WETH to the attacker EOA (output.txt:1435,

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-TermFinanceGovernanceTakeover_exp`: loss ~$8.5M — this PoC reproduces 2,841.743517563533112109 WETH (~$6.86M at ~$2,414/ETH). A second executor later drained ~1.68M USDC. Live tx #1 credited 2,841.743535791961701401 WETH (one extra block of Aave/Morpho yield).; date Ethereum mainnet (chainId 1) / fork block 25,816,048 (pre-tx #1) / 23 Aug 2026.
- Registry classes: `vuln/governance/proposal-manipulation · vuln/governance/timelock-bypass · vuln/access-control/centralization`.
