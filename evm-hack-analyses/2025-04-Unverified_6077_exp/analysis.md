# 2025-04 — unverified `0x607742A2` (Base): its `uniswapV3SwapCallback(amount0Delta, amount1Delta, data)` takes a **`payer` straight from the attacker-controlled `data`**, reads the token from `token0()`/`token1()` **on `msg.sender`**, and does `transferFrom(payer, msg.sender, amount)` — no pool check: spend a victim's approvals: 22.51 WETH + 27,260 USDC

**Incident summary:** The unverified contract at `0x607742A2Adea4037020e11Bb67CB98E289E3eC7D` (Base; bytecode PUSH0-era) is a generic "router/swap-executor" helper with exactly two external selectors: `0x3f1caa96` (a swap helper, reverts `"Expired"` if `deadline < block.number`) and **`0xfa461e33`** = **`uniswapV3SwapCallback(int256,int256,bytes)`** — the vulnerable entry point. In a correct router the callback must verify `msg.sender` is the expected pool (e.g. `CallbackValidation.verifyCallback`), but **this contract does not**: it (1) takes a `payer` address straight out of the attacker-controlled `data` blob, (2) reads which token to move by calling `token0()`/`token1()` **on `msg.sender`** (the caller), and (3) executes `token.transferFrom(payer, msg.sender, amount)` — pushing the payer's tokens to whoever called the callback. Missing caller authentication on an externally-callable callback → spending other users' ERC20 approvals (CWE-862).

Attack (Base, block **28,791,090**, **April 2025**, tx `0x1a6002d8aee205dff67cb2cdaf60569721655857d49ffe2ce81e10fde8c45946`; attacker EOA/contract `0x780e5cb8de79846f35541b700637057c9ddded68` as caller; victim EOA `0xddddF3D84a1E94036138Cab7ff35d003c1207A77` had granted approvals to the contract):
1. deploys a tiny contract whose `token1()` returns the desired token (WETH then USDC);
2. calls `uniswapV3SwapCallback(0, 22.51e18, data = victim)` → the helper runs `WETH.transferFrom(victim, attackerContract, 22.51e18)`;
3. repeats with USDC: `USDC.transferFrom(victim, attackerContract, 27,260e6)`;
4. net **22.51 WETH + 27,260.02 USDC ≈ $62.8K** (reported ~$62.3K).

**Loss: ~$62.3K.** Bug class: **missing caller authentication on an externally-callable callback → spending other users' ERC20 approvals (CWE-862, missing access control)**.

| Field | Value |
|---|---|
| Date | April 2025 (block **28,791,090**) |
| Chain / block | Base |
| Vulnerable contract | `0x607742A2Adea4037020e11Bb67CB98E289E3eC7D` (unverified) |
| Victim | EOA `0xddddF3D84a1E94036138Cab7ff35d003c1207A77` |
| Attacker | `0x780e5cb8de79846f35541b700637057c9ddded68` |
| Attack tx | `0x1a6002d8aee205dff67cb2cdaf60569721655857d49ffe2ce81e10fde8c45946` |
| Loss | **22.51 WETH + 27,260 USDC (~$62.3K)** |
| Bug class | Permissionless `uniswapV3SwapCallback` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-Unverified_6077_exp/Unverified_6077_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Unverified_6077_exp" (rewrite)

Fake pool with `token1()` = WETH → call `uniswapV3SwapCallback(0, amount, victim)` → `transferFrom(victim, attacker, amount)`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-Unverified_6077_exp` forks Base at block **28,791,090**:

- PoC: **22.51 WETH + 27,260.02 USDC** (tx `0x1a6002d8…5946`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
