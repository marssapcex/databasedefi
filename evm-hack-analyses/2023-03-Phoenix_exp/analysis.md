# 2023-03 — Phoenix (PHX): `phxProxy` exposes an unauthenticated `delegateCallSwap(bytes)` that runs arbitrary calldata as the proxy — `buyLeverage(8000e6)` first parks ~18,228 USDC of WETH in the proxy, then `swapExactTokensForTokens(WETH→SHITCOIN)` sends it to the attacker's own thin pair: ~$1M+ real (10,131.59 USDC PoC)

**Incident summary:** **Phoenix (PHX)** is a Polygon options/leveraged-trading protocol built on a delegatecall proxy **`phxProxy`** (`0x65BaF1DC6fA0C7E459A36E2E310836B396D1B1de`, Solidity v0.5.16, optimizer 200 runs; active logic impl `0x6d68bEB09ea7e76d561EA8C4Aac34A6611dd9821`). Its implementation exposes **`delegateCallSwap(bytes data)`** that **executes arbitrary calldata in the proxy's own context** — no access control. Because the proxy's fallback delegates every call to the implementation, any implementation function without a self-guard is callable by anyone *as the proxy*; `delegateCallSwap` is a literal "run this calldata as me" primitive.

Attack (Polygon, fork block **40,066,946**, Mar 2023, real tx `0x6fa6374d43df083679cdab97149af8207cda2471620a06d3f28b115136b8e2c4`; PoC `ContractTest` `0x7FA9385b…1496`, attacker token `SHITCOIN` `0x5615dEB7…b72f`):
1. calls the legitimate **`phxProxy.buyLeverage(8000e6, …)`** — taking 8,000 USDC (in the PoC, flash-loaned), borrowing more from Phoenix's internal money pool `0xd0289082cf4c5c2ba448B4B9c67232729aa75EfA`, and swapping the combined **~18,228 USDC into WETH that now sits in the proxy** (supposed to stay as collateral);
2. calls the unprotected **`phxProxy.delegateCallSwap(swapData)`** where `swapData` encodes `swapExactTokensForTokens(proxyWethBalance, …, [WETH, SHITCOIN], phxProxy, …)` — the proxy, as itself, transfers its own WETH into the attacker's SHIT/WETH QuickSwap pair (seeded moments earlier with 0.007 WETH / 0.007 SHIT) and receives the attacker's minted SHITCOIN;
3. the attacker swaps the SHITCOIN back to WETH/USDC, repays the flash loan, keeping **10,131,590,116 = 10,131.59 USDC** in the scaled PoC; the real attack drained **~$1M+ USDC**.

**Loss: ~$1M+ USDC in the real attack; the PoC nets 10,131.59 USDC.** Bug class: **missing access control on a generic call-by-data primitive (`delegateCallSwap`), turning the proxy into a universal drain for whatever it holds**.

| Field | Value |
|---|---|
| Date | Mar 2023 (fork block **40,066,946**) |
| Chain / block | Polygon |
| Vulnerable contract | `phxProxy` `0x65BaF1DC6fA0C7E459A36E2E310836B396D1B1de` (v0.5.16, opt 200); impl `0x6d68bEB0…9821` |
| Victim pool | `phxProxy` balance + Phoenix money pool `0xd0289082cf4c5c2ba448B4B9c67232729aa75EfA` |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496`; token `SHITCOIN` `0x5615dEB7…b72f` |
| Attack tx | `0x6fa6374d43df083679cdab97149af8207cda2471620a06d3f28b115136b8e2c4` |
| Loss | **~$1M+ (10,131.59 USDC PoC net)** |
| Bug class | Missing access control on `delegateCallSwap(bytes)` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Phoenix_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Phoenix_exp" (rewrite)

`phxProxy` exposes `delegateCallSwap(bytes)` — arbitrary calldata executed in the proxy's context, unguarded. The attacker first runs `buyLeverage(8000e6)` so the proxy holds ~18,228 USDC worth of WETH, then `delegateCallSwap` swapping the proxy's WETH for the attacker's SHITCOIN in a self-seeded 0.007/0.007 pair. Repay → **10,131.59 USDC** in the scaled PoC (~$1M+ real).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-Phoenix_exp` forks Polygon at block **40,066,946**:

- PoC: 8,000 USDC flash → `buyLeverage` → ~18,228 USDC → `delegateCallSwap` WETH→SHITCOIN → sell → **10,131,590,116 (10,131.59 USDC)** (tx `0x6fa6374d…e2c4`).
- Registry notes: proxy v0.5.16 opt 200; classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
