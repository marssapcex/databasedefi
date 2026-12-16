# 2023-04 — Sushi RouteProcessor2: the pool address is read straight from caller-supplied `route` bytes, and `uniswapV3SwapCallback` only checks `msg.sender == lastCalledPool` — point it at your own contract, re-enter the callback with `abi.encode(token, victim)`, and `safeTransferFrom` any approver's tokens to yourself: ~$3.3M aggregate (100 WETH per PoC call)

**Incident summary:** **`RouteProcessor2`** (`0x044b75f554b886A065b9567891e45c79542d7357`, Solidity v0.8.10, optimizer 10,000,000 runs) is the Sushi aggregator's on-chain route executor. To swap on a Uniswap-V3-style pool it reads the pool address **straight out of the caller-supplied `route` bytes**, stashes it in `lastCalledPool`, and calls `pool.swap(...)`. The V3 pool is expected to call back into `uniswapV3SwapCallback(...)`, where the router pays what it owes by transferring tokens **from an address encoded in the callback `data`**. The only guard is `require(msg.sender == lastCalledPool)` — but `lastCalledPool` is whatever the attacker put in the route; there is **no check that it is a real Uniswap V3 pool** from the canonical factory (the NatSpec even says it should be checked). So the attacker points the "pool" at their own contract, re-enters the callback, and the router executes `BPT.safeTransferFrom(victim, attacker, amount)` for any token the victim had approved to the router.

Attack (Ethereum mainnet, fork block **17,007,841**, 9 April 2023, sample tx `0x04b166e7b4ab5105a8e9c85f08f6346de1c66368687215b0e0b58d6e5002bc32`; attacker EOA `0x047547A4fa4a67C1032d249B49EC1a79c0460BAD`; PoC `SushiExp` `0x7FA9385b…1496` doubles as the fake pool):
1. sets the "pool" to the attacker's own contract;
2. calls `processRoute(...)` — the router dutifully calls `attacker.swap(...)`;
3. inside the fake `swap`, the attacker re-enters **`uniswapV3SwapCallback(amount, 0, abi.encode(WETH, victim))`**;
4. `msg.sender == lastCalledPool` passes (the attacker *is* `lastCalledPool`), so the router runs `WETH.safeTransferFrom(victim, msg.sender /* attacker */, amount)`;
5. since real users had granted the router unlimited allowances (normal aggregator UX), the attacker can move **any approved token, any amount, from any approver** — a classic "allowance drainer" enabled by trusting an unverified callback source.

PoC pulls **100 WETH** (`100000000000000000000` wei) out of victim `0x31d3243CfB54B34Fc9C73e1CB1137124bD6B13E1` in a single `processRoute` call (cost-in 0). **Loss: ~$3.3M aggregate across all affected approvers** (PoC demonstrates 100 WETH).

**Bug class: missing pool-authenticity validation → arbitrary external call with unvalidated callback → theft of any approved token.**

| Field | Value |
|---|---|
| Date | April 9, 2023 (fork block **17,007,841**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `RouteProcessor2` `0x044b75f554b886A065b9567891e45c79542d7357` (v0.8.10, opt 10,000,000) |
| Victim in PoC | `0x31d3243CfB54B34Fc9C73e1CB1137124bD6B13E1` (WETH approver) |
| Attacker EOA / contract | `0x047547A4fa4a67C1032d249B49EC1a79c0460BAD` / `SushiExp` `0x7FA9385b…1496` |
| Sample attack tx | `0x04b166e7b4ab5105a8e9c85f08f6346de1c66368687215b0e0b58d6e5002bc32` |
| Loss | **~$3.3M aggregate (100 WETH PoC)** |
| Bug class | Missing pool validation → callback drain of approved tokens |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Sushi_Router_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Sushi_Router_exp" (rewrite)

`processRoute` takes the V3 "pool" from attacker-supplied `route` bytes. The callback only checks `msg.sender == lastCalledPool` — which is the attacker. It then calls `safeTransferFrom(tokenFromData, msg.sender, amount)` on the encoded victim. PoC: fake pool re-enters `uniswapV3SwapCallback` and pulls **100 WETH** from `0x31d3243C…13E1`; ~$3.3M aggregate.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-Sushi_Router_exp` forks Ethereum at block **17,007,841**:

- PoC: `processRoute` → fake pool → callback → victim `0x31d3243C…13E1` → **+100 WETH** (sample tx `0x04b166e7…bc32`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/dependency/unsafe-external-call`.
