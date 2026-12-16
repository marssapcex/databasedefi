# 2026-06 — ATOHook: <!-- non-defihacklabs -->

**Incident summary:** 1. ATOHook is a Uniswap v4 hook with a Synthetix-style native ETH reward stream. Accrued balances live in mapping(address => uint256) public rewards at base slot 17. 2. The contract also inherits Solady ReentrancyGuard, which stores its lock at a fixed namespaced slot 0x02215292eb9609279094554c6e223f800950648ddfa3da30329838d6c170928d (not in sequential layout). 3. For the attacker-chosen address 0x2441E480F62bf609A08dA09143e4BAf8a817D757, so rewards[attackContract] is the guard. 4. getReward() is nonReentrant. Entry sstores sentinel 0xffffffffffffff into the guard. That value is then read as the claimable reward and paid as ETH. Exit sstores codesize() back into the same slot. Repeat 200× → 14.4115 ETH. Each component is correct in isolation. The bug is composition: a fixed-slot library + a sequential mapping whose key can be chosen by the attacker. ATOHook pairs a bonding-curve token (ATO) with a Uniswap v4 hook. Sell fees and curve surplus feed a reward residual (rewardPool() = balance − reserve − feesAccrued). Stakers earn weight and claim native ETH via getReward(). Access contro

**Loss: 14.411518807585587 ETH (exactly 200 × 0xffffffffffffff wei).** Bug class: **vuln/access-control/proxy-storage-collision · vuln/logic/incorrect-state-transition · vuln/logic/reward-calculation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 25244685 (first drain in 25244686) / ~2026-06-07 |
| Chain / block | Ethereum mainnet / fork 25244685 (first drain in 25244686) / ~2026-06-07 |
| Vulnerable contract | ATOHook — 0xA10De71ddB4E0d51938ef6e0118822e157a62888 (Uniswap v4 bonding-curve hook + Synthetix-style ETH rewards) |
| Attacker | 0x2D2AaFC193C24E59Bd16139056Ac9b4df4D37Ad0 |
| Attacker contract | 0x2441E480F62bf609A08dA09143e4BAf8a817D757 (CREATE at block 25244005) |
| Attack tx | First drain (n=100): 0xeabb150c… · Second (n=200): 0xe4e2cc3b… |
| Loss | 14.411518807585587 ETH (exactly 200 × 0xffffffffffffff wei) |
| Bug class | vuln/access-control/proxy-storage-collision · vuln/logic/incorrect-state-transition · vuln/logic/reward-calculation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-ATOHook_exp/ATOHook_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-ATOHook_exp" (rewrite)

1. ATOHook is a Uniswap v4 hook with a Synthetix-style native ETH reward stream. Accrued balances live in mapping(address => uint256) public rewards at base slot 17. 2. The contract also inherits Solady ReentrancyGuard, which stores its lock at a fixed namespaced slot 0x02215292eb9609279094554c6e223f800950648ddfa3da30329838d6c170928d (not in sequential layout). 3. For the attacker-chosen address 0x2441E480F62bf609A08dA09143e4BAf8a817D757, so rewards[attackContract] is the guard. 4. getReward() is nonReentrant. Entry sstores sentinel 0xffffffffffffff into the guard. That value is then read as the claimable reward and paid as ETH. Exit sstores codesize() back into the same slot. Repeat 200× → 14.4115 ETH. Each component is correct in isolation. The bug is composition: a fixed-slot library + a sequential mapping whose key can be chosen by the attacker. ATOHook pairs a bonding-curve token (ATO) with a Uniswap v4 hook. Sell fees and curve surplus feed a reward residual (rewardPool() = balance − reserve − feesAccrued). Stakers earn weight and claim native ETH via getReward(). Access contro

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-ATOHook_exp`: loss 14.411518807585587 ETH (exactly 200 × 0xffffffffffffff wei); date Ethereum mainnet / fork 25244685 (first drain in 25244686) / ~2026-06-07.
- Registry classes: `vuln/access-control/proxy-storage-collision · vuln/logic/incorrect-state-transition · vuln/logic/reward-calculation · vuln/logic/missing-check`.
