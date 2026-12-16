# 2021-09 — NowSwap: the same 1/10 `K` check drains **535,706 USDT + 158.28 WETH** from the NWETH/NBU pair

**Incident summary:** NowSwap is an Ethereum DEX whose pair contract is the same Nimbus-family `NimbusPair` code. On **15 September 2021** (block 13,229,001; the registry PoC replays at fork block 13,225,516) an attacker exploited the **invalid `K` check**: in `swap()` the balance side is scaled by `10000` (to express a 0.15% fee, `amountIn × 15`) while the reserve side stays at `1000²`, so the inequality is **100× too loose** — `balance0·balance1 ≥ reserve0·reserve1 / 100`. With the flash-swap callback (`NimbusCall`), the attacker called `swap()` asking for about 99% of the pool's NBU, repaid only **1/10** of it in the callback, and the corrupted check passed (by a reported **10.9×** margin; a correct Uniswap V2 check would have reverted by ~9×). Below, Halborn explains it as the same error as the April 2021 Uranium Finance hack: a `K` constant of `1000` changed in two places of the code but not the third, so the check enforced only **1/10 of the real K**, letting the attacker swap **1 wei for ~98%** of the contract's value. NowSwap's loss was **535,706 USDT and 158.28 WETH (~$1.07M)** from the NWETH/NBU pair; the USDT was swapped to ETH via 1inch and laundered through Tornado Cash in four transactions. The protocol had been live about six months after **two audits**; its code was not open source. NowSwap's own statement said the team compared the attack with Nimbus and "found no correlation between the root causes" — a claim at odds with the pair-code comparison in the registry's PoC. The registry entry `2021-09-NowSwap_exp` replays one swap on the NWETH/NBU pair draining **6,247.5 NBU** (pool's NBU side reduced ~89%) from a zero starting balance.

| Field | Value |
|---|---|
| Date | 15 September 2021 (attack tx block 13,229,001) |
| Chain / block | Ethereum mainnet; registry PoC forks at **13,225,516** |
| Vulnerable contract | `NimbusPair` — `0xA0Ff0e694275023f4986dC3CA12A6eb5D6056C62` (Solidity v0.8.0+commit.c7dfd78e, optimizer on, 999999 runs); vulnerable token per PoC header `0xa14660a33cc608b902f5bb49c8213bd4c8a4f4ca` |
| Victim pool | NWETH/NBU pair `0xA0Ff0e…56C62`; token0 (NWETH-side) `0x0BCd83DF58a1BfD25b1347F9c9dA1b7118b648a6`, token1 NBU `0xEB58343b36C7528F23CAAe63a150240241310049` |
| Attacker contract | `0x5676e585bf16387bc159fd4f82416434cda5f1a3` |
| Attack tx | block 13,229,001 (USDT→ETH via 1inch, ETH to Tornado Cash in 4 txs) |
| Loss | **535,706 USDT + 158.28 WETH** (~$1.07M); pool TVL fell from ~$1,069,197 to ~$24.15; registry PoC: **+6,247.5 NBU** in one swap |
| Bug class | Broken constant-product (`x·y ≥ k`) check — 100× scaling mismatch in `swap()`; same family as Uranium Finance |

## Sources (analysis articles)

1. **Halborn (Rob Behnke)** — *Explained: The NowSwap Protocol Hack (September 2021)*, 17 September 2021 — <https://www.halborn.com/blog/post/explained-the-nowswap-protocol-hack-september-2021>
2. **BlockSec** — *@nowswap_org was hacked… total losses around 158.28 WETH and 535,706 USDT*, 15 September 2021 — <https://twitter.com/BlockSecTeam/status/1438100688215560192>
3. **PeckShield** — *Indeed, the current implementation only enforces 1/10 of K!*, 15 September 2021 — <https://twitter.com/peckshield/status/1438061295534698498>

> The sections below are full English rewrites of the three articles/alerts (facts, figures and addresses preserved; wording is our own). The originals at the links above are the authoritative text. Source-level notes come from the registry's extracted `NimbusPair` code.

---

## 1. Halborn — "Explained: The NowSwap Protocol Hack (September 2021)" (rewrite)

On **September 15, 2021**, the NowSwap DEX was the victim of a hack. The attacker exploited a vulnerability in the protocol's code that enabled them to extract **$1 million** in tokens from the project.

### Inside the attack

The details of the NowSwap hack are very familiar: they mirror the **Uranium Finance hack** of April 2021. The Uranium Finance and NowSwap hacks were made possible by an error when updating the smart contract's code. The original code contained a value, **K, of 1,000** in three different places. The update changed this value in two places but not the third. This third location was a check of the value of K, but it **only checked for a value 1/10 of the actual value**. This enabled the attacker to **swap 1 wei for 98% of the value** stored in the contract.

### Lessons learned

The NowSwap contract code is **not open-source**, which makes it more difficult for bugs to be detected and reported by security researchers. However, an attacker determined the code contained the same error as Uranium Finance and exploited it. The incident demonstrates the importance of open-sourcing code, staying aware of past security incidents in DeFi, and undergoing a complete security audit before launching any smart contract code.

---

## 2. BlockSec — alert thread (rewrite)

BlockSec reported: "@nowswap_org was hacked. The total losses are around **158.28 WETH** and **535,706 USDT**. The attacker also hacked the **Nimbus**, with a loss around **1.45 ETH**." BlockSec's follow-up thread noted the attacker used an **invalid `K` value check** in the pair contract to swap **1 wei** for about **98%** of the value held. The attacker converted the USDT to ETH via **1inch** and then laundered it through **Tornado Cash** in four transactions.

---

## 3. PeckShield — alert thread (rewrite)

PeckShield: "Indeed, the current implementation only enforces **1/10 of K**! The hacker grabs 535K USDTs and 158 WETHs. The USDTs have been swapped into ETH via @1inch and then washed via @TornadoCash."

As analysed in the Nimbus entry (`2021-09-Nimbus_exp`), the `NimbusPair.swap()` code that both protocols share writes:

```solidity
uint balance0Adjusted = balance0.mul(10000).sub(amount0In.mul(15));   // LHS × 10000
uint balance1Adjusted = balance1.mul(10000).sub(amount1In.mul(15));   // LHS × 10000
require(balance0Adjusted.mul(balance1Adjusted)
        >= uint(_reserve0).mul(_reserve1).mul(1000**2), 'Nimbus: K'); // RHS × 1000²
```

The left-hand product is scaled by `10000² = 10⁸` and the right by `1000² = 10⁶` — a factor of 100. Put differently, the pool may be left with as little as **1/100 of its original `k`** after a swap.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-09-NowSwap_exp` replays one `swap()` on the NWETH/NBU pair on a mainnet fork at block **13,225,516**:

- The attacker contract `0x5676e585bf16387bc159fd4f82416434cda5f1a3` calls `swap()` on `0xA0Ff0e694275023f4986dC3CA12A6eb5D6056C62` asking for ~99% of the pool's NBU, and in the `NimbusCall` callback repays only ~1/10 of what it received.
- Outcome at the fork: **LHS 10.885 ≥ RHS 1** under the buggy check (passes), whereas the correct check would give **0.1089 < 1** (revert); net to attacker **+6,247.523 NBU**; the pool's NBU side drops ~89%.
- Live incident: 158.28 WETH + 535,706 USDT drained (pool TVL from ~$1,069,197 to ~$24.15), later bridged via 1inch and Tornado Cash; attack in block **13,229,001**.
- Registry notes: `NimbusPair` Solidity v0.8.0+commit.c7dfd78e, optimizer 999999 runs; token0 `0x0BCd83DF58a1BfD25b1347F9c9dA1b7118b648a6`, token1 NBU `0xEB58343b36C7528F23CAAe63a150240241310049`.
