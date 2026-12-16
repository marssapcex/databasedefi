# 2021-12 — Visor Finance: `RewardsHypervisor.deposit()` calls back into a caller-supplied "Visor" contract, minting 195M vVISR for a 0-VISR deposit and draining 8.8M VISR

**Incident summary:** Visor Finance's `RewardsHypervisor` (staking contract `0xC9f27A50f82571C1C8423A42970613b8dBDA14ef`) lets users stake the **VISR** token and receive **vVISR** shares. Its `deposit()` computes shares from the deposited amount, but when the depositor (`from`) is a **contract other than the caller**, it executes an **unverified callback path**: it calls `from.owner()` (and expects it to equal the caller) and then calls **`from.delegatedTransferERC20(token, from, amount)`** — trusting the caller-supplied contract to implement `IVisor.delegateTransferERC20` and to actually move the VISR. On **21 December 2021 (14:29:11 UTC)** an attacker deployed `0x10C509AA9ab291C76c45414e7CdBd375e1D5AcE8`, had it claim `owner() == attacker` and implement `delegatedTransferERC20` so that it **re-entered `deposit()`** with the same parameters instead of transferring VISR. The outer and inner deposits both computed ~**97,624,975 vVISR** shares for a 100M-VISR nominal deposit that transferred **0 VISR**, so the attacker ended with **195,249,950 vVISR**. They then withdrew with those shares and received **8,812,958 VISR** (the hypervisor held 9,219,200 VISR) out of a contract holding ≈9.22M VISR, sold **5,200,000 VISR** on Uniswap V2 for ~133 ETH (nearly emptying the ETH/VISR pair), and sent the ETH to Tornado Cash. VISR was worth ~$0.93 at the time — the loss is put at **~$8.2M**, and the token collapsed ~90%+. The registry PoC (`2021-12-Visor_exp`) reproduces the core primitive at fork block **13,849,006**: **97,624,975 vVISR minted for 0 VISR deposited**, a claim on the whole hypervisor balance. The team called the root cause the **unverified external transfer**: `RewardsHypervisor` should rely on a fixed implementation such as `ERC20.transferFrom`, not on a user-supplied contract. Visor committed to audits by Quantstamp and ConsenSys Diligence and a new token (replacing the VISR ticker) with a 1:1 redemption from a pre-hack snapshot.

| Field | Value |
|---|---|
| Date | 21 December 2021, 14:29:11 UTC (fork block **13,849,006**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `RewardsHypervisor` — `0xC9f27A50f82571C1C8423A42970613b8dBDA14ef` (Solidity v0.7.6, optimizer 800 runs) |
| Share token / underlying | `vVISR` `0x3a84aD5d16aDBE566BAA6b3DafE39Db3D5E261E5`; `VISR` `0xF938424F7210f31dF2Aee3011291b658f872e91e` |
| Attacker | EOA `0x8ef73f1828D7eAAe80B8dC55a8C9F4576A4D6D6e`; attack contract `0x10C509AA9ab291C76c45414e7CdBd375e1D5AcE8`; representative tx `0x69272d8c84d67d1da2f6425b339192fa472898dce936f24818fec3cee8d8906d` (some trackers quote `0x69272d8c…c1ff3f` for a companion transfer) |
| Loss | **~$8.2M** — ≈ **8,812,958 VISR** drained from the RewardsHypervisor (which held 9,219,200 VISR); 5.2M VISR sold for ~**133 ETH** on Uniswap V2 then sent to Tornado; PoC: **97,624,975 vVISR minted for 0 VISR deposited** (195,249,950 total with the re-entry) |
| Bug class | Unverified external token transfer — trusting an attacker-controlled `from` contract to (a) self-report its `owner()` and (b) actually move the deposited token, plus a missing reentrancy guard |

## Sources (analysis articles)

1. **Optimaginating** — *Two vulnerabilities in one function — the analysis of Visor Finance exploit*, 22 December 2021 — <https://optimaginating.medium.com/two-vulnerabilities-in-one-function-the-analysis-of-visor-finance-exploit-a15735e2492>
2. **Visor Finance** — *Post-Mortem for vVISR staking contract exploit and upcoming migration*, January 2022 — <https://medium.com/visorfinance/post-mortem-for-vvisr-staking-contract-exploit-and-upcoming-migration-7920e1dee55a>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Optimaginating — "Two vulnerabilities in one function — the analysis of Visor Finance exploit" (rewrite)

The attackers exploited vulnerabilities in Visor Finance via a malicious contract and forged a transaction to **deposit 200 million tokens** into Visor Finance's stake-mining contract **`0xc9f27a50f82571c1c8423a42970613b8dbda14ef`**, thereby acquiring **195,249,950 vVISR** stake certificates. Then **8,812,958 VISR** were withdrawn from the stake-mining contract using those certificates. The transaction: `0x69272d8c84d67d1da2f6425b339192fa472898dce936f24818fda415c1c1ff3f`.

**Exploit process:**
1. Deploy the attack contract `0x10c509aa9ab291c76c45414e7cdbd375e1d5ace8`.
2. Call the `deposit` function of the stake-mining contract through the attack contract, specifying the amount of tokens deposited (`visrDeposit`) to be **100 million**, with the `from` being the attack contract and the beneficiary the attacker's address `0x8efab89b497b887cdaa2fb08ff71e4b3827774b2`.
3. At line 53, the amount of stake certificates (`shares`) is calculated as **97,624,975 vVISR**.
4. Since `from` is an attack contract, `deposit()` executes the `if` branch at lines 56–59 and **calls the specified function on the attack contract**:
   - (1) At line 57 it calls the **`owner()`** function of the attack contract. As long as the attack contract sets the return value to the contract's own address, it passes the check at line 57.
   - (2) At line 58 it calls the attack contract's **`delegatedTransferERC20`** function. Here **reentrancy** is executed: the attack contract calls **`deposit()` again** with the parameters unchanged, so the stake-mining contract runs the step-3 process a second time.
   - (3) When the second execution reaches line 58, the attack contract does nothing (so the recursion stops).
5. Due to reentrancy, the stake-mining contract issues **two stake certificates of 97,624,975 vVISR** to the hacker, totalling **195,249,950 vVISR**.
6. **Withdraw.** The hacker swaps 195,249,950 vVISR to **8,812,958 VISR** via a withdrawal transaction (`0x6eabef1bf310a1361041d97897c192581cd9870f6a39040cd24d7de2335b4546`). At that time, the stake-mining contract held **9,219,200 VISR**.
7. Through **UniswapV2**, the hacker exchanges **5,200,000 VISR for WETH** — this almost empties the ETH liquidity of the ETH/VISR trading pair — and sends the obtained **133 ETH** to Tornado.

**Two vulnerabilities in one function** (`RewardsHypervisor`):
1. **The call does not restrict the target contract** — the hacker can call any contract and take over the stake-mining contract's execution flow. This is the **primary** vulnerability and the root cause.
2. **The function is not protected against reentrancy** — this is the minor vulnerability, leading to a miscalculation of stake-certificate amounts; not the main exploit, but exploitable for a separate attack.

**Recommended fixes:** (1) when making external contract calls, add a **whitelist** to prohibit arbitrary contract calls, especially key calls that can control the contract's execution flow; (2) use OpenZeppelin's `ReentrancyGuard` on the function.

---

## 2. Visor Finance — "Post-Mortem for vVISR staking contract exploit and upcoming migration" (rewrite)

Visor Finance is the DeFi protocol for active liquidity management, building on Uniswap v3. On **December 21st, 2021, 02:29:11 PM UTC**, a malicious contract **drained Visor Finance's staking contract of 8,812,958 VISR tokens**. The attack was made possible by **implementing the `IVisor.delegateTransferERC20` interface** and calling the staking contract's **`withdraw`** function with the desired VISR amount. **Dependence on an arbitrary `IVisor.delegateTransferERC20` implementation by the caller** allowed the attack to take place. There was a **secondary migration contract used for the ENS-ETH vault** that also took advantage of the same `IVisor.delegateTransferERC20` exploit; funds will be reimbursed.

The staking contract **should not rely on a user-provided contract to implement the required transfer function**; it should instead rely on a fixed transfer implementation such as **`ERC20.transferFrom`**. Visor is engaged with **Quantstamp and ConsenSys Diligence** for December and January audits, and the new staking contract will be included.

**Migration.** Launching a new token that replaces the old one is confusing if the ticker stays the same, so Visor opted to **replace the old VISR ticker with a new one**. All tokenomics stay the same, and there will be a redemption (from the snapshot time) of **1:1** with the new token, including those staked in the vVISR contract and those staked in Tokemak. Listings of the new token on registries are underway. **No one should buy VISR as it will not be redeemable for the new token.** Before the exploit, liquidity was provided on both Uniswap v2 and Uniswap v3; the exact same amount of ETH and tokens will be placed in liquidity positions immediately after the new token and the migration contract are deployed.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-12-Visor_exp` reproduces the core primitive on a mainnet fork at block **13,849,006**:

- The PoC's attack contract supplies itself as `from`, reports `owner() == attacker`, and its `delegatedTransferERC20` **re-enters `deposit()`** instead of moving VISR — yielding **97,624,975 vVISR minted for 0 VISR deposited** (in the live tx, two such passes → **195,249,950 vVISR**).
- The hypervisor holds **9.22M VISR** vs **9.00M vVISR** supply at the fork block; the attacker's shares then redeem for the real VISR and leave a claim on the **entire 8.8M VISR** stake.
- Live figures: **8,812,958 VISR** withdrawn; 5.2M VISR sold for ~**133 ETH** on Uniswap V2; VISR ~$0.93 → loss ≈ **$8.2M**; representative attack tx `0x69272d8c84d67d1da2f6425b339192fa472898dce936f24818fec3cee8d8906d`.
- Registry notes: `RewardsHypervisor` Solidity v0.7.6 (optimizer, 800 runs); attacker EOA `0x8ef73f1828D7eAAe80B8dC55a8C9F4576A4D6D6e`, contract `0x10C509AA9ab291C76c45414e7CdBd375e1D5AcE8`; secondary victim: the ENS-ETH vault migration contract using the same interface.
