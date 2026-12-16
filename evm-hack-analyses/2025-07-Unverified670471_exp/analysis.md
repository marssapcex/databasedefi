# 2025-07 — unverified proxy `0x6704713B` (ETH): its `receiveFlashLoan` callback **doesn't check `msg.sender == BalancerVault`** — relay a real Balancer flash-loan callback into it and force it to repay the loan with **its own funds**: 484.9 mETH (~$1,818)

**Incident summary:** The victim `0x6704713B32CB1B3e89B0CF7D77417807061BdEB8` (Ethereum, unverified proxy → `0x0b512509…` → working impl) is configured as a **Balancer `IBalancerFlashLoanRecipient`**: Balancer's `Vault.flashLoan(recipient, tokens, amounts, userData)` transfers the tokens to the recipient, calls `recipient.receiveFlashLoan(...)`, then checks its own balances are restored. **The flaw: the victim's `receiveFlashLoan` callback does not verify `msg.sender == BalancerVault`** — any caller can forward a Balancer flash-loan callback payload to it and make it act as the borrower, **repaying the loan out of its own funds** (missing auth / incorrect state transition / unsafe external call — a confused-deputy callback).

Attack (Ethereum mainnet, block **23,006,171**, **2025-07**, tx `0x6a2a9f48ff78966cb44772c3551a56d7c5b788168f81cae8d06006c79a86fc16`; attacker EOA `0xe4B97Db5FAF476DB464Bc271097Fac97d6CE3783`, contract `0x2Db9F0A1e21a68b5dF3B0ab9F5CEb154eFA26f2D` `BalancerCallbackExploit`):
1. the attacker's own contract acts as the *real* Balancer recipient of a flash loan (0.4735 WETH, 0.0005229 WBTC, 18.718 USDC — repeated three times, once per token);
2. inside its `receiveFlashLoan` it forwards the same callback to the victim `0x6704713B…`, which repays the loan from its own balance and leaves the borrowed principal with the attacker;
3. WBTC and USDC proceeds swapped to WETH (via mETH);
4. net **484.9 mETH ≈ 0.4849 ETH (~$1,818.33)**.

**Loss: ~$1,818.33 (484.9 mETH).** Bug class: **the victim's `receiveFlashLoan` callback does not check `msg.sender == BalancerVault`, so any caller can forward a Balancer flash-loan callback and force it to repay the loan out of its own funds**.

| Field | Value |
|---|---|
| Date | 2025-07 (block **23,006,171**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | unverified proxy `0x6704713B32CB1B3e89B0CF7D77417807061BdEB8` |
| Attacker | EOA `0xe4B97Db5…3783` / contract `0x2Db9F0A1…6f2D` |
| Attack tx | `0x6a2a9f48ff78966cb44772c3551a56d7c5b788168f81cae8d06006c79a86fc16` |
| Loss | **484.9 mETH (~$1,818.33)** |
| Bug class | Unchecked flash-loan callback sender |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-Unverified670471_exp/Unverified670471_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Unverified670471_exp" (rewrite)

Attacker is real Balancer recipient → forwards `receiveFlashLoan` to victim → victim repays from its own balance → 484.9 mETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-Unverified670471_exp` forks Ethereum at block **23,006,171**:

- PoC: 3 tokens (0.4735 WETH, 0.0005229 WBTC, 18.718 USDC); **484.9 mETH ≈ 0.4849 ETH (~$1,818.33)** (tx `0x6a2a9f48…fc16`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/dependency/unsafe-external-call`.
