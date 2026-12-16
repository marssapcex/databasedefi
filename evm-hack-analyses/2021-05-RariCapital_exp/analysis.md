# 2021-05 — Rari Capital Ethereum Pool: an accounting re-entrancy through Alpha Homora's `ibETH.work()`

**Incident summary:** Rari Capital's Ethereum Pool kept part of its ETH in Alpha Homora's **ibETH** token and valued that position as `ibETH.totalETH() / ibETH.totalSupply()`. `ibETH.totalETH()` is the quantity of ETH backing ibETH, and inside Alpha Homora's `Bank.work()` — a function that lets anyone open a leveraged position with **arbitrary strategy data** — the ETH is moved to a worker and the **debt value is updated at the very end**, so for the duration of the callback `totalETH()` can be temporarily inflated (or the pool's assets transiently mis-stated). On **8 May 2021**, starting at 13:48 UTC, an attacker repeatedly: flash-borrowed **59,000 ETH** from dYdX; deposited it into the Rari Ethereum Pool, receiving **REPT** shares; called `Bank.work()` with a custom strategy containing an "evil" `fToken` whose fake `safeApprove` forwarded **2,000 ETH** into the Bank (temporarily inflating the ibETH/ETH rate) and **re-entered the Rari pool to withdraw its 59,000 ETH** — using **fewer REPT** than it had just deposited because of the inflated rate; repaid the dYdX loan; and recovered the 2,000 ETH from the Bank at the end of the transaction. The net difference of ~30 REPT per round was then redeemed through `donate`. Over ~50 minutes the campaign drained **~2,600 ETH (~$10M)** — about **60%** of all user funds in Rari's Ethereum Pool. The attacker address (`0xCB36b1ee0Af68Dce5578a487fF2Da81282512233`) is the same address that exploited Value DeFi on BSC a day earlier. Alpha Homora was paused at 14:34 UTC, saving ~$6M more; the loss was covered by protocol funds and a compensation vote.

| Field | Value |
|---|---|
| Date | 8 May 2021, exploit started 13:48 UTC, paused 14:34 UTC (~50 minutes) |
| Chain / block | Ethereum mainnet; registry PoC forks at block **12,394,009** |
| Vulnerable contract | Alpha Homora v1 `ibETH` `Bank` — `0x67B66C99D3Eb37Fa76Aa3Ed1ff33E8e39F0b9c7A` (Solidity v0.5.16, optimizer 200 runs) |
| Victim integrator | Rari Capital Ethereum Pool — `RariFundManager` proxy `0x2f755e8980f0c2E81681D82CCCd1a4BD5b4D5D46` (impl `0xEC260f5a7A729bB3D0C42d292DE159b4cB1844a3`); valuation logic `0xED2CD60C0000a990A5ffAf0E7ddc70A37d7C623f`, controller `0xa422890cbBE5EAa8f1c88590fBab7F319D7e24B6` |
| Strategy involved | `SushiswapGoblin` `0x9EED7274Ea4b614ACC217e46727d377f7e6F9b24`; attacker-supplied strategy `0x81796c4602B82054a727527CD16119807b8C7608` |
| Flash-loan source | dYdX `SoloMargin` `0x1E0447b19BB6EcFdAe1e4AE1694b0C3659614e4e` (58,903 WETH per the registry; Nipun: 59k ETH) |
| Attacker EOA | `0xCB36b1ee0Af68Dce5578a487fF2Da81282512233` |
| Attack tx (one of) | `0x171072422efb5cd461546bfe986017d9b5aa427ff1c07ebe8acc064b13a7b7be` |
| Loss | ~2,600 ETH (~$10M), 60% of the Rari Ethereum Pool; registry PoC single-tx profit **32.319065291206975917 ETH** |
| Bug class | Cross-contract read-only/accounting re-entrancy — integrator reads a share price mid-`work()` while the underlying balance is transiently mutated |

## Sources (analysis articles)

1. **Rari Capital (David Lucid)** — *5/8/2021: Rari Capital Ethereum Pool — Post-Mortem* — <https://medium.com/rari-capital/5-8-2021-rari-ethereum-pool-post-mortem-60aab6a6f8f9>
2. **Nipun Pitimanaaree (Alpha Finance)** — *(5/8/21) Rari Capital Exploit Timeline & Analysis* — <https://nipunp.medium.com/5-8-21-rari-capital-exploit-timeline-analysis-8beda31cbc1a>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Rari Capital (David Lucid) — "5/8/2021: Rari Capital Ethereum Pool — Post-Mortem" (rewrite)

### What happened

That morning an attacker stole approximately **2,600 ETH**, around **$10m USD** at the time. The funds were extracted from Rari Capital's Ethereum Pool before the attacker was stopped when the contracts were paused. The loss equates to **60% of all users' funds** in the Rari Capital Ethereum Pool. Rari's core contributors say they take the attack extremely seriously, describe exactly what happened, and promise a follow-up post on paths toward making everyone whole.

### The mechanism

The Rari Capital Ethereum Pool deposits ETH into Alpha Finance's **ibETH** token as one of its yield-generating strategies. This strategy tracks the value of its ibETH as **`ibETH.totalETH() / ibETH.totalSupply()`**.

According to Alpha Finance, `ibETH.totalETH()` is vulnerable to manipulation **inside the `ibETH.work` function**, and a user of `ibETH.work` can call any contract it wants inside `ibETH.work` — including the Rari Capital Ethereum Pool deposit and withdrawal functions.

**The attacker repeatedly executed the following steps inside `ibETH.work` (simplified):**

1. Flash-loan ETH from dYdX.
2. Deposit that ETH into the Rari Capital Ethereum Pool.
3. Manipulate the value of `ibETH.totalETH()` by pushing it artificially high.
4. Withdraw more ETH from the Rari Capital Ethereum Pool than was deposited, because the pool's balances are artificially inflated (because `ibETH.totalETH()` is artificially inflated).
5. At the end of `ibETH.work`, the value of `ibETH.totalETH()` returns to its true value, leading the pool's balances to end up lower than before the attack — the attacker withdrew more than they deposited while the balance was artificially inflated.

Unfortunately, Rari's contributors were **not aware** that `ibETH.totalETH()` could be manipulated for the duration of these external calls from `ibETH.work`, nor of the flexibility of `ibETH.work` to call any contract. Rari's integration of Alpha was audited by **Quantstamp**, but they were not aware of these conditions either.

### Measures going forward

1. **Enlist the protocols Rari integrates to review the integrations** for security — by far the most important measure, since the protocols know their own code best.
2. **Check invariants that shouldn't need checking but act as failsafes**: e.g. check that the value per share of a lossless pool has not dropped below its last known value; for pools where impermanent loss is possible, set a loss threshold at which the pool pauses itself.
3. **Prevent deposits and withdrawals in the same block (or timelock up to one hour)** to mitigate flash-loan-based attacks.
4. **Internally review integrated protocols** for attack vectors.
5. Enlist more top auditing firms beyond Quantstamp and Omniscia; another audit with **OpenZeppelin** was already planned.

---

## 2. Nipun Pitimanaaree (Alpha Finance) — "(5/8/21) Rari Capital Exploit Timeline & Analysis" (rewrite)

*Exploiter address (the same address as the ValueDeFi exploiter on BSC):* `0xcb36b1ee0af68dce5578a487ff2da81282512233`. *Exploiter net gain:* ~2,600 ETH (~$10M).

On Saturday 8 May at **13:48 UTC**, an exploiter started a series of transactions against Rari Capital's Ethereum Pool and extracted **~2,600 ETH** in a process lasting **~50 minutes**.

### High-level analysis

- Rari's Ethereum Pool contract calculates the ibETH/ETH exchange rate as **`ibETH.totalETH() / ibETH.totalSupply()`** from the ibETH contract — which can lead to an incorrect assumption during the `work` function call, where the **debt value gets updated towards the very end**.
- `ibETH` is the interest-bearing ETH token on Alpha Homora, representing a user's share of the ETH lending pool.
- Alpha Homora is intentionally designed to support untrusted strategies, as long as certain invariants hold at the end (e.g. the position's collateral value > debt value).

### Timeline

- **13:48 UTC** — exploiter starts executing.
- **14:15 UTC** — Alpha is notified of a suspicious transaction by both PeckShield and its own monitoring; PeckShield and Alpha each begin investigating.
- **14:22 UTC** — PeckShield and Alpha confirm something is wrong and it is definitely an exploit; all team members are gathered.
- **14:29 UTC** — PeckShield figures out the potential cause; work begins on pausing the exploiter's actions.
- **14:34 UTC** — actions to Alpha Homora are temporarily paused to prevent further damage; investigation of the damage continues. *Note: the exploiter's transactions started reverting — $6M was saved.*
- **14:37 UTC** — PeckShield and Alpha conclude that Alpha Homora funds are safe and Rari funds are at a loss.
- **14:43 UTC** — Rari team notified while the root cause is being found.
- **14:55 UTC** — Rari Capital withdraws all funds from ibETH to prevent further damage.
- **14:57 UTC** — a war room is created with several parties.
- **15:06 UTC** — announcement on Alpha's Twitter that funds on Alpha Homora are safe.
- **15:20 UTC** — checks that no further exploit on Rari is possible if Alpha Homora is re-enabled.
- **17:15 UTC** — activities on Alpha Homora re-enabled after final confirmation there are no more potential issues on Rari.

### The exploit technically

The exploit comes in a set of **2 (repeated) transactions**:

**Tx 1 — the `work` call to Alpha Homora:**

1. Exploiter flash-loans **59k ETH** from dYdX.
2. Puts the 59k ETH into the Rari ETH pool (using the correct ibETH/ETH conversion rate), obtaining **REPT** (Rari's ETH share).
3. Calls Alpha Homora Bank's `work` function with custom encoded data.
4. Homora Bank calls the strategy with the custom data, which encodes an **evil `fToken` contract**.
5. The strategy calls the fake `safeApprove` function in the evil `fToken` contract, which — instead of doing a token approval — does: (1) **transfer 2k ETH to the Bank contract → ibETH/ETH rate temporarily inflated**; (2) **re-entrant call into the Rari ETH Pool contract to withdraw the transferred 59k ETH** — the amount of REPT used is slightly less because of the inflated ibETH/ETH rate.
6. Exploiter repays the flash-loaned 59k ETH to dYdX.
7. The transferred 2k ETH is transferred back at the end of the transaction from Homora Bank to the exploiter.
8. Exploiter nets profit of **~30 REPT** from the difference between steps 2 and 5.

**Tx 2 — the `donate` call to RariFundController:**

1. Exploiter calls `donate` to redeem **underlying ETH** from the extra REPT.

**Remarks.** Thanks go to the PeckShield team for the quick notification and thorough investigation. The war room quickly set up after the exploit included DeFi developers and white-hats from CREAM, Yearn, Emiliano Bonassi and Calvin Chu.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-05-RariCapital_exp` reproduces one round on a mainnet fork at block **12,394,009**:

- The harness takes a **58,903 WETH** dYdX flash loan, deposits ETH into the Rari Ethereum Pool (`RariFundManager` `0x2f755e…`), then calls `Bank.work()` on ibETH `0x67B66C99D3Eb37Fa76Aa3Ed1ff33E8e39F0b9c7A` with the attacker strategy `0x81796c4602B82054a727527CD16119807b8C7608`, which calls back into the pool while `totalETH()` is inflated.
- Single-transaction profit logged by the test: **+32.319065291206975917 ETH**; the live campaign repeated this across many transactions for ~2,600 ETH (~$11M; Rari's own post-mortem says ~$10M).
- Registry notes: Bank/Goblin/Strategy are Solidity **v0.5.16** (optimizer on, 200 runs); flash loan source is dYdX `SoloMargin` `0x1E0447b19BB6EcFdAe1e4AE1694b0C3659614e4e`; the `SushiswapGoblin` strategy is `0x9EED7274Ea4b614ACC217e46727d377f7e6F9b24`.
