# 2026-10 — Yapeswap: Yapeswap — Zero-Quorum Governance Capture, Then a Fake Yearn Vault

**Incident summary:** Yapeswap is a Uniswap V2 fork whose pairs farm a share of reserves into a Yearn vault chosen by YapeFactory.registry. Who may change that registry is feeToSetter, and at the fork that role sits behind TimelockedGovernance 0x463Ee0E8…78D8B, which WorkersUnion drives. WorkersUnion’s passing rule is totalForVotes > totalAgainstVotes once totalForVotes >= minimumVotes. The configured minimum is zero: a proposal passes on any strictly positive for-vote if nobody votes against. Voting power is the square root of a veYAPE lock. YAPE is swappable. 0.001 WETH buys 364,156,621.096224367726737573 YAPE from the YAPE/WETH pair (output.txt:415), and that lock is enough. The PoC buys YAPE, locks it, proposes setFeeToSetter(attacker), warps, votes, warps, schedules, warps, and executes. factory.feeToSetter() is then the attacker contract (output.txt:357). It calls setOperator and setRegistry, installs a vault whose deposit() transferFroms the tokens to itself, sets the farming ratio to 100%, and rebalances both tokens of six pairs. keepBalance does not save the reserves: _toYearn credits farming[tok

**Loss: Reported about $21.9K (SlowMist, 25 Oct 2026), including Yearn positions this PoC does not unwind. This reproduction’s liquid-reserve drain, priced in the test, is $2,254.32393044 (output.txt:363): 163.743781027207428308.** Bug class: **vuln/governance/proposal-manipulation · vuln/logic/state-update · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / fork block 26,202,000 / incident 25 Oct 2026 |
| Chain / block | Ethereum (chainId 1) / fork block 26,202,000 / incident 25 Oct 2026 |
| Vulnerable contract | YapeFactory 0x46aDc1C052Fafd590F56C42e379d7d16622835a2. WorkersUnion proxy 0x5D35809b5558FbD8eFa18AE1B202db1973b95DdB (impl 0x3b5161078a7218398A6e03Df994DAd8F30367A69). Pairs drained listed below. SquareRootVoteCounter 0xb32870D82BF4E2d1f046d09b599ccB30f8A47A2c. |
| Victim / pool | Tokens |
| Attacker | 0x6e523866424220b3cb2cab88ba2195cfa5636b12 |
| Attacker contract | Live 0x327bf6dfc38a79393f78866c705193c39b04be01 (became operator and feeTo). Live malicious registry 0xC620CA5b2A63cdb792d462898010d2be4421b5A7. PoC Attacker is 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f; its registry is 0x104fBc016F4bb334D775a19E8A6510109AC63E00 |
| Attack tx | Historical capture executed through governance on 25 Oct 2026. This PoC does not replay that tx hash. It submits its own proposal on a fork before the real proposal existed (block 26,202,000) and warps the real pending, voting, and timelock windows. |
| Loss | Reported about $21.9K (SlowMist, 25 Oct 2026), including Yearn positions this PoC does not unwind. This reproduction’s liquid-reserve drain, priced in the test, is $2,254.32393044 (output.txt:363): 163.743781027207428308 DAI, 148.578005 USDC, 805.879296 USDT, 0.426300217673777164 WETH, 0.00119509 WBTC (output.txt:358–output.txt:362). |
| Bug class | vuln/governance/proposal-manipulation · vuln/logic/state-update · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-Yapeswap_exp/Yapeswap_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-Yapeswap_exp" (rewrite)

Yapeswap is a Uniswap V2 fork whose pairs farm a share of reserves into a Yearn vault chosen by YapeFactory.registry. Who may change that registry is feeToSetter, and at the fork that role sits behind TimelockedGovernance 0x463Ee0E8…78D8B, which WorkersUnion drives. WorkersUnion’s passing rule is totalForVotes > totalAgainstVotes once totalForVotes >= minimumVotes. The configured minimum is zero: a proposal passes on any strictly positive for-vote if nobody votes against. Voting power is the square root of a veYAPE lock. YAPE is swappable. 0.001 WETH buys 364,156,621.096224367726737573 YAPE from the YAPE/WETH pair (output.txt:415), and that lock is enough. The PoC buys YAPE, locks it, proposes setFeeToSetter(attacker), warps, votes, warps, schedules, warps, and executes. factory.feeToSetter() is then the attacker contract (output.txt:357). It calls setOperator and setRegistry, installs a vault whose deposit() transferFroms the tokens to itself, sets the farming ratio to 100%, and rebalances both tokens of six pairs. keepBalance does not save the reserves: _toYearn credits farming[tok

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-Yapeswap_exp`: loss Reported about $21.9K (SlowMist, 25 Oct 2026), including Yearn positions this PoC does not unwind. This reproduction’s liquid-reserve drain, priced in the test, is $2,254.32393044 (output.txt:363): 163.743781027207428308 DAI, 148.578005 USDC, 805.879296 USDT, 0.426300217673777164 WETH, 0.00119509 WBTC (output.txt:358–output.txt:362).; date Ethereum (chainId 1) / fork block 26,202,000 / incident 25 Oct 2026.
- Registry classes: `vuln/governance/proposal-manipulation · vuln/logic/state-update · vuln/logic/missing-validation`.
