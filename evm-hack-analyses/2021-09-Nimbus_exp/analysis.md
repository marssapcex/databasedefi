# 2021-09 — Nimbus `NimbusPair`: balance side scaled ×10000, reserve side left at 1000², so the `K` check allows taking ~99% and repaying ~10%

**Incident summary:** Nimbus' exchange on Ethereum uses `NimbusPair`, a near-verbatim Uniswap V2 pair fork. It changed the swap fee to **0.15%** (`amountIn × 15`) and, to express that fee, multiplied balances by **`10000`** in the `K` invariant — while leaving the right-hand side at Uniswap's `mul(1000**2)`. The left side is therefore scaled by `10000² = 10⁸` and the right by `1000² = 10⁶`: the `balance0Adjusted × balance1Adjusted ≥ reserve0 × reserve1 × 1000²` requirement is effectively **100× too loose** (it only demands that the post-swap product stay above **1/100** of the pre-swap reserve product). With Uniswap's optimistic transfer and flash-swap callback (`NimbusCall`), an attacker can call `swap()`, take out **99%** of one side of a pair and have the callback repay only about **1/10** of what was taken, with the broken check passing at ~10.9× headroom. On **September 2021** (block 13,225,516) this was used against multiple Nimbus pairs — BlockSec's announcement of the NowSwap/Nimbus incident reported **1.45 ETH** lost on the Nimbus USDT/NBU pair; the registry entry `2021-09-Nimbus_exp` replays a single `swap()` on the USDT/NBU pair `0xc0A6B8c534FaD86dF8FA1AbB17084A70F86EDDc1` (reserves 82.60 USDT / 280.90 NBU) that extracts **73.60 USDT** — the primitive is repeatable and drains a pool over many calls. The same bug class (a 1/10 `K` check) also hit NowSwap the same day — see `2021-09-NowSwap_exp`. `NimbusPair` is Solidity v0.8.0, optimizer 999999 runs.

| Field | Value |
|---|---|
| Date | September 2021 (block 13,225,516; the NowSwap/Nimbus incident was reported 15 September 2021) |
| Chain / block | Ethereum mainnet; registry PoC forks at **13,225,516** |
| Vulnerable contract | `NimbusPair` — `0xc0A6B8c534FaD86dF8FA1AbB17084A70F86EDDc1` (Solidity v0.8.0, optimizer 999999 runs); broken check at `NimbusPair.sol:404–408` |
| Victim pool | USDT/NBU pair `0xc0A6B8c534FaD86dF8FA1AbB17084A70F86EDDc1` (token0 = USDT `0xdAC17F958D2ee523a2206206994597C13D831ec7`, token1 = NBU `0xEB58343b36C7528F23CAAe63a150240241310049`) |
| Attacker | PoC harness `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; live incident attacker per BlockSec/Nimbus announcements |
| Loss | this tx: **73.60 USDT** drained (81.78 USDT pulled, 8.18 repaid) from a pool holding 82.60 USDT; BlockSec reported ~**1.45 ETH** total loss on the Nimbus pair |
| Bug class | Broken constant-product (`x·y ≥ k`) invariant check — wrong numeric scaling factor (`10000` on balances vs `1000²` on reserves) |

## Sources (analysis articles)

1. **BlockSec** — *@nowswap_org was hacked… the attacker also hacked the Nimbus (loss around 1.45 ETH)*, 15 September 2021 — <https://twitter.com/BlockSecTeam/status/1438100688215560192>
2. **PeckShield** — *Indeed, the current implementation only enforces 1/10 of K!* (NowSwap/Nimbus `K` check), 15 September 2021 — <https://twitter.com/peckshield/status/1438061295534698498>

> The sections below are full English rewrites of the two firm alerts (facts, figures and addresses preserved; wording is our own), plus source-level detail from the registry's extracted `NimbusPair` code.

---

## 1. BlockSec — alert thread on the NowSwap and Nimbus hacks (rewrite)

BlockSec reported on 15 September 2021 that **@nowswap_org was hacked**, with total losses around **158.28 WETH and 535,706 USDT**. "The attacker also hacked the **Nimbus**, with a loss around **1.45 ETH**." BlockSec's follow-up thread noted the exploit used an invalid `K` value check in the pair contract (the same weakness later confirmed by Halborn as a 1/10 `K` check mirroring Uranium Finance), allowing the attacker to swap **1 wei** for about **98%** of the value stored in the contract. Nimbus and NowSwap pairs share the same `NimbusPair` code lineage, and both incidents landed at block 13,225,516 (Nimbus) and 13,229,001 (NowSwap) within hours of each other.

---

## 2. PeckShield — alert thread (rewrite)

PeckShield's alert: "Indeed, the current implementation only enforces **1/10 of K**! The hacker grabs 535K USDTs and 158 WETHs. The USDTs have been swapped into ETH via @1inch and then washed via @TornadoCash."

PeckShield's reading of the pair contract's `swap()` check: in Uniswap V2 the invariant is written with a consistent scale — `balance0Adjusted = balance0 * 1000 - amount0In * 3`, `balance1Adjusted = balance1 * 1000 - amount1In * 3`, and `require(balance0Adjusted * balance1Adjusted >= reserve0 * reserve1 * 1000**2, 'UniswapV2: K')`. In the Nimbus-family pair, developers changed the fee to `amountIn * 15` (0.15%) and multiplied the **balance** by `10000` but left the **reserve** side at `1000**2` — leaving the comparison enforcing only a tenth of the intended `K` protection (100× in product terms, i.e. ~10× per reserve side).

### Registry source detail — the buggy code (from the extracted `NimbusPair.sol`)

```solidity
uint balance0Adjusted = balance0.mul(10000).sub(amount0In.mul(15));
uint balance1Adjusted = balance1.mul(10000).sub(amount1In.mul(15));
require(balance0Adjusted.mul(balance1Adjusted) >= uint(_reserve0).mul(_reserve1).mul(1000**2), 'Nimbus: K');
```

Since `balanceAdjusted × balanceAdjusted` is scaled by `10000² = 10⁸` and the invariant threshold by `1000² = 10⁶`, the check reduces to `balance0·balance1 ≥ reserve0·reserve1 / 100`. A flash-swap caller can therefore legitimately extract up to ~99% of a reserve and return ~10%, which is exactly the ratio the PoC executes: it asks for 99% of the pool's USDT (81.78 USDT), repays `amount0Out / 10` (8.18 USDT) inside the `NimbusCall` callback, and nets 73.60 USDT with the broken check passing at ~10.9× headroom (the correct invariant would have reverted by a factor of ~9). The pair also routes a small referral fee (`amountIn × 3 / 1994`) to the factory's `nimbusReferralProgram`; `mint`, `burn`, `swap`, `skim`, `sync` and the `lock` modifier are otherwise standard Uniswap V2.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-09-Nimbus_exp` replays one `swap()` on a mainnet fork at block **13,225,516**:

- Pair `0xc0A6B8c534FaD86dF8FA1AbB17084A70F86EDDc1` holds `reserve0 = 82,604,959` USDT (6 decimals) and `reserve1 = 280,901,368,924,817,109,893` NBU (18 decimals).
- The PoC calls `swap()` to pull 99% of the USDT (81.78 USDT), repays 8.18 USDT inside the flash-swap callback, and walks away with **73,601,019** units = **73.60 USDT** profit, starting from a zero balance.
- The same primitive is repeatable across every Nimbus pair; BlockSec's incident report puts the Nimbus loss at ~**1.45 ETH**.
- Registry notes: `NimbusPair` Solidity v0.8.0 with optimizer 999999 runs; victim token USDT is `0xdAC17F958D2ee523a2206206994597C13D831ec7`, NBU `0xEB58343b36C7528F23CAAe63a150240241310049`.
