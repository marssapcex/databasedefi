# 2025-10 — BaseSwapCallback router (Base): public `uniswapV3SwapCallback` accepts any contract that answers `token0()` as a "pool" and decodes an attacker-chosen payer — drain prior approvers: ~55.51 WETH (~$220K)

**Incident summary:** The unverified Base router-like contract `0xE143b486ab0413Df0D6DAd2caf6d2f61CAC54730` (5,591 bytes) exposes `uniswapV3SwapCallback(int256,int256,bytes)` **without verifying that `msg.sender` is a genuine Uniswap V3 pool created by a trusted factory**. Its only "auth" is calling `msg.sender.token0()` so the caller *looks* like a pool; it then decodes attacker-controlled `data` as `(payer, recipient)` and does `WETH.transferFrom(payer, msg.sender, amount0Delta)` when `amount0Delta > 0`. A correct integrator would do `CallbackValidation.verifyCallback(factory, PoolKey{…})` — this one omits it (missing callback auth / unsafe external call), so **anyone who ever approved the contract can be drained by a one-line fake pool** (`token0()` returns WETH; call `uniswapV3SwapCallback(victimBal, -1, abi.encode(victim, fakePool))`).

Attack (Base, block **37,487,849** (fork 37,487,848), **~Oct 30, 2025**, tx `0x4449114ceaedd11e8f1363c5e53507198323a63cb6958dc26078fc016d0d4b27`; attacker EOA `0x2a49c6fd18bd111d51c4fffa6559be1d950b8eff`, contract `0xf1a3686f4D394E52d9fdF60132e46EBdCD231B01`; victim `0xc0fFeE479E4cD49eafBA87449225e17c53251226` held 55.514876455905996937 WETH with ~2,996 WETH allowance to the router):
1. deploys `FakePool` with `token0() → WETH`;
2. calls `uniswapV3SwapCallback(victimBal, -1, abi.encode(victim, fakePool))`;
3. the router pulls WETH from the victim to the fake pool;
4. live attacker used a MEV-style multicall bot and ~219 repeated ~0.253 WETH pulls totaling **55.51 WETH (~$220K)**; the PoC drains the full balance in one callback.

**Loss: ~55.51 WETH (~$220K).** Bug class: **missing callback authentication — any contract implementing `token0()` can invoke `uniswapV3SwapCallback` and `transferFrom` prior approvers**.

| Field | Value |
|---|---|
| Date | ~Oct 30, 2025 (block **37,487,849**) |
| Chain / block | Base |
| Vulnerable contract | `0xE143b486ab0413Df0D6DAd2caf6d2f61CAC54730` (unverified) |
| Victim / approver | `0xc0fFeE479E4cD49eafBA87449225e17c53251226` |
| Attacker | EOA `0x2a49c6fd…8eff` / contract `0xf1a3686f…1B01` |
| Attack tx | `0x4449114ceaedd11e8f1363c5e53507198323a63cb6958dc26078fc016d0d4b27` |
| Loss | **~55.51 WETH (~$220K)** |
| Bug class | Missing callback auth |

## Sources (analysis articles)

1. **Registry write-up** — `2025-10-BaseSwapCallback_exp/BaseSwapCallback_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BaseSwapCallback_exp" (rewrite)

Fake pool (`token0()` → WETH) calls public `uniswapV3SwapCallback` with payer = victim → `transferFrom` drains ~55.51 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-10-BaseSwapCallback_exp` forks Base at block **37,487,848**:

- PoC: victim balance **55.514876455905996937 WETH**; allowance ~2,996 WETH (tx `0x4449114c…4b27`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
