# 2023-10 — DePayRouterV1: `route()` checks only that the **output** token balance didn't drop, executes a caller-supplied plugin array with no de-duplication (pass the swap plugin twice → two swaps paid by one transfer-in), and trusts an attacker-deployed output token/pool — drain the router's idle 877.96 USDC: +870.92 USDC

**Incident summary:** **`DePayRouterV1`** (`0xae60aC8e69414C2Dc362D0e6a03af643d1D85b92`, Solidity `>=0.7.5 <0.8.0`, `abicoder v2`) is a generic "swap-and-pay" router: `route(path, amounts, addresses, plugins)` pulls the input token **once**, runs a caller-supplied **plugin list**, then checks only that the balance of the **last token in the path did not go down** (lines 759-763). Three flaws compose: (1) the post-condition protects only `path[last]`, not `path[0]` or tokens the router custodies; (2) `plugins` is a caller-supplied array looped over in `_execute()` with **no de-duplication and no per-plugin accounting** (791-808) — passing `DePayRouterV1Uniswap01` (`0xe04b08Dfc6CaA0F4Ec523a3Ae283Ece7efE00019`) **twice** performs two `swapExactTokensForTokens(amounts[0], …)` calls while `_ensureTransferIn()` collected `amounts[0]` once, so the second swap spends USDC already sitting in the router; (3) the output token and its pool are attacker-controlled — mint a fake ERC-20, seed a FakeToken/USDC pair at `1e30 : 1`, route `USDC → FakeToken`, then `removeLiquidity()`.

Attack (Ethereum mainnet, fork at **18,281,129**, tx in 18,281,130, **4 October 2023**, tx `0x9a036058afb58169bfa91a826f5fcf4c0a376e650960669361d61bef99205f35`; attacker EOA `0x7f284235aef122215c46656163f39212ffa77ed9`, contract `0xba2aa7426ec6529c25a38679478645b2db5fa19b`; flash from Uni V2 USDC/WETH pair):
1. the router held **877.96 USDC** idle (slot `0x46662b86…` = 877,961,918);
2. duplicate Uniswap plugin + fake output pair route that USDC into the attacker's pool;
3. `removeLiquidity()` returns it; net **+870,917,089** (matches reported **870,917,088**, 1-wei rounding) after ~7.04 USDC flash-loan fee — campaign across victim tokens ~$827–$2.3K.

**Loss: ~870.92 USDC this tx.** Bug class: **broken accounting invariant — balance check guards the output token only, while the plugin list executes an arbitrary number of times against funds the router already holds**.

| Field | Value |
|---|---|
| Date | October 4, 2023 (fork at **18,281,129**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `DePayRouterV1` `0xae60aC8e69414C2Dc362D0e6a03af643d1D85b92` |
| Vulnerable plugin | `DePayRouterV1Uniswap01` `0xe04b08Dfc6CaA0F4Ec523a3Ae283Ece7efE00019` |
| Attacker | EOA `0x7f284235…7ed9` / contract `0xba2aa742…fa19b` |
| Attack tx | `0x9a036058afb58169bfa91a826f5fcf4c0a376e650960669361d61bef99205f35` |
| Loss | **+870.92 USDC** |
| Bug class | Output-only balance check + repeated plugin |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DePayRouter_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DePayRouter_exp" (rewrite)

Swap plugin twice + fake pool → router's 877.96 USDC out → **+870.92 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-DePayRouter_exp` forks Ethereum at block **18,281,129**:

- PoC: **+870,917,089** (reported 870,917,088) (tx `0x9a036058…5f35`).
- Registry notes: classes `vuln/logic/missing-check · vuln/logic/incorrect-order-of-operations · vuln/access-control/missing-auth`.
