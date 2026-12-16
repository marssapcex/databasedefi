# 2023-05 — BabyDoge FarmZAP: `buyTokensAndDepositOnBehalf(IFarm farm, …)` trusts a caller-supplied `farm` — pass your own contract, `stakeToken()` picks the output token, `depositOnBehalf()` no-ops, and the max allowance lets you `transferFrom` the freshly swapped tokens out of the ZAP: +428.36 WBNB (~$128K; ~$7.5M total)

**Incident summary:** **`FarmZAP`** (`0x451583B6DA479eAA04366443262848e27706f762`, Solidity v0.8.16, optimizer 200 runs) is BabyDoge's "zapper": it takes one input token, swaps it via the BabyDoge router to a farm's stake token, and deposits the result into that farm on your behalf. In **`buyTokensAndDepositOnBehalf(IFarm farm, uint256 amountIn, uint256 amountOutMin, address[] path)`** the `farm` address is **entirely caller-controlled and never validated**:
1. it reads the destination token from `farm.stakeToken()` — attacker-controlled;
2. performs the swap, leaving the bought tokens sitting **in the ZAP contract**;
3. grants the `farm` a `type(uint256).max` allowance over the bought token via `_approveIfRequired`;
4. calls `farm.depositOnBehalf(received, msg.sender)` — attacker-controlled, **a no-op**.

Attack (BSC, block **28,593,354**, 28 May 2023, tx `0x098e7394a1733320e0887f0de22b18f5c71ee18d48a0f6d30c76890fb5c85375`; attacker EOA `0xcBC0d0c1049Eb011D7C7cFc4ff556d281f0aFEbb`, contract `0x51873a0b615a51115f2cfbc2e24d9db4bfa2e6e2`; manipulated BABYDOGE/WBNB pair `0xc736cA3d9b1E90Af4230BD8F9626528B3D4e0Ee0`; BabyDogeSwap routing pair `0x0536c8b0c3685b6e3C62A7b5c4E8b83f938f12D1`): the attacker passes **their own contract** as `farm`; its `stakeToken()` returns whatever token the swap should produce, and its `depositOnBehalf()` does nothing. The freshly swapped tokens are stranded inside FarmZAP, but the attacker now holds an **unlimited allowance** and pulls them out with a plain `transferFrom` — a free swap-and-keep. Chaining swaps (WBNB → BABYDOGE → WBNB) through both PancakeSwap and the BabyDogeSwap router while round-tripping a flash-loaned **80,000 WBNB** extracts **+428.36 WBNB** in one atomic transaction; the campaign lost **~$7.5M** in total.

**Loss: 428.36 WBNB (~$128K) in this transaction; ~$7.5M total across repeated runs.** Bug class: **untrusted external call/phantom-deposit — caller-supplied `farm` used for `stakeToken()`, `depositOnBehalf()` and receives a max allowance**.

| Field | Value |
|---|---|
| Date | May 28, 2023 (block **28,593,354**) |
| Chain / block | BSC |
| Vulnerable contract | `FarmZAP` `0x451583B6DA479eAA04366443262848e27706f762` (v0.8.16, opt 200) |
| Token involved | BabyDoge `CoinToken` `0xc748673057861a797275CD8A068AbB95A902e8de` |
| Pools | BABYDOGE/WBNB pair `0xc736cA3d9b1E90Af4230BD8F9626528B3D4e0Ee0`; BabyDogeSwap pair `0x0536c8b0c3685b6e3C62A7b5c4E8b83f938f12D1` |
| Attacker | EOA `0xcBC0d0c1049Eb011D7C7cFc4ff556d281f0aFEbb` / contract `0x51873a0b…e6e2` |
| Attack tx | `0x098e7394a1733320e0887f0de22b18f5c71ee18d48a0f6d30c76890fb5c85375` |
| Loss | **428.36 WBNB (~$128K); ~$7.5M total** |
| Bug class | Caller-controlled `farm` drains swapped tokens via max allowance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BabyDogeCoin_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BabyDogeCoin_exp" (rewrite)

`buyTokensAndDepositOnBehalf(IFarm farm, …)` reads `farm.stakeToken()`, swaps to it (tokens stay in FarmZAP), approves `farm` for max, calls `farm.depositOnBehalf(...)`. With `farm = attacker`, `depositOnBehalf` is a no-op and the attacker `transferFrom`s the output: flash 80,000 WBNB → chained swaps → **+428.36 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-BabyDogeCoin_exp` forks BSC at block **28,593,354**:

- PoC: 80,000 WBNB flash → fake farm → unlimited allowance → `transferFrom` → **+428.36 WBNB** (tx `0x098e7394…5375`).
- Registry notes: FarmZAP v0.8.16 opt 200; classes `vuln/dependency/unsafe-external-call · vuln/logic/missing-validation`.
