# 2022-10 — 0x0000…a47b1 MEV bot: anything can request a Balancer flash loan with the bot as `recipient`, so `receiveFlashLoan()` runs unauthenticated and 187.56 WETH of idle balance walks out

**Incident summary:** On **13 October 2022** (Ethereum block **15,741,332**, tx `0x35ecf595864400696853c53edf3e3d60096639b6071cadea6076c9c6ceb921c1`) the MEV bot **`0x00000000000A47b1298f18Cf67de547bbE0D723F`** (unverified bytecode) lost its **entire idle WETH balance — 187.56 WETH (~$245K at the time)**. The bot is a flash-loan arbitrage executor whose **`receiveFlashLoan(address[] tokens, uint256[] amounts, uint256[] feeAmounts, bytes userData)`** handler (the Balancer Vault callback) has **no access control and no initiator check**: anyone can call **Balancer's Vault `flashLoan()`** (`0xBA12222222228d8Ba445958a75a0704d566BF2C8`) specifying **the bot as `recipient`**, so Balancer itself calls the bot's `receiveFlashLoan`; inside that call the bot executes whatever the caller's `userData` tells it to — in the attack the attacker's data drives it to **transferring its WETH** (or approving/executing an arbitrary call with the bot's authority) out to the attacker. The `FlashLoan(recipient, token, amount, feeAmount)` event (topic `0x0d7d75e0…95f0`) shows the Vault sending the loan to the bot's hook; the attacker then swept the WETH.

Attacker EOA `0x1dc90b5b7FE74715C2056e5158641c0af7d28865`, contract `0x4b77c789fa35B54dAcB5F6Bb2dAAa01554299d6C`; infrastructure used: Balancer Vault (free flash loan) and a Uniswap V3 0.05% WETH/USDC pool `0x88e6…5640`. **Loss: 187.56 WETH (~$245K) — the bot's entire idle WETH balance.** Bug class: **missing access control on a flash-loan callback (unauthenticated `receiveFlashLoan` executor)** — same family as BNB48 (Sep 2022, `pancakeCall`) and BADCODE (Sep 2022, dYdX `callFunction`): the callback must `require(msg.sender == Balancer Vault)` **and** `require(msg.sender == address(this))` or validate the `userData` was self-initiated.

| Field | Value |
|---|---|
| Date | 13 October 2022 (block **15,741,332**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MEV bot `0x00000000000A47b1298f18Cf67de547bbE0D723F` (unverified) — unauthenticated `receiveFlashLoan` |
| Victim | The MEV bot itself (idle WETH operating balance) |
| Routing infra used | Balancer Vault (free flash loan) `0xBA12222222228d8Ba445958a75a0704d566BF2C8`; Uniswap V3 0.05% WETH/USDC pool `0x88e6…5640` |
| Attacker | EOA `0x1dc90b5b7FE74715C2056e5158641c0af7d28865`; contract `0x4b77c789fa35B54dAcB5F6Bb2dAAa01554299d6C` |
| Attack tx | `0x35ecf595864400696853c53edf3e3d60096639b6071cadea6076c9c6ceb921c1` |
| Loss | **187.56 WETH (~$245K)** — the bot's entire idle WETH |
| Bug class | Missing access control on a flash-loan callback (unauthenticated `receiveFlashLoan` executor) |

## Sources (analysis articles)

1. **Etherscan** — attack tx `0x35ecf595…21c1` (Balancer `FlashLoan` event, recipient = `0x0000…a47b1`) — <https://etherscan.io/tx/0x35ecf595864400696853c53edf3e3d60096639b6071cadea6076c9c6ceb921c1>
2. **DeFiHackLabs (SunWeb3Sec)** — *MEVa47b_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MEVa47b_exp" (rewrite)

The bot `0x0000…a47b1` is an unverified MEV arbitrage executor that receives **Balancer flash loans**. Its **`receiveFlashLoan`** callback is the Balancer Vault hook; **nothing in it authenticates the initiator** — it only checks `msg.sender == Balancer Vault` implicitly (the Vault is the only caller that can legally reach it, but the *recipient* of a Vault flash loan is **caller-specified**). The attacker calls **`Balancer Vault.flashLoan(recipient = bot, tokens, amounts, userData = <attacker data>)`**: the Vault calls the bot's `receiveFlashLoan`, the bot decodes `userData` and runs the attacker-controlled operations with its own authority — in the reproduced attack it **approves and/or transfers the bot's idle WETH** (187.56 WETH) to the attacker contract, then the loan is repaid (fee 0 in the reproduced trace, per the `FlashLoan` event with `feeAmount: 0`).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-MEVa47b_exp` forks Ethereum at block **15,741,332**:

- PoC: call Balancer Vault `0xBA12…F2C8` `flashLoan` with `recipient = 0x00000000000A47b1298f18Cf67de547bbE0D723F` → `receiveFlashLoan` executes the attacker's `userData` → **187.56 WETH** transferred to attacker contract `0x4b77…9d6C` (tx `0x35ecf595…21c1`).
- Registry notes: bot unverified; Balancer Vault v0.7.1, UniV3 SwapRouter v0.7.6; bug class "missing access control on a flash-loan callback (unauthenticated `receiveFlashLoan` executor)".
