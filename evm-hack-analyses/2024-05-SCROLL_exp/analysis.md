# 2024-05 — SCROLL (ETH): a **trap token whose `balanceOf(UniversalRouter)` returns `type(uint256).max`** — the router's permissionless `execute` + `TRANSFER` command (0x05) blindly sends `value` from its own balance, so telling it to send 136,275,915 SCROLL to the SCROLL/WETH pair satisfies the pair and drains all 76.36 WETH

**Incident summary:** The Uniswap **UniversalRouter** (`0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD`, solidity ^0.8.17) is a stateless multicall router intended to hold no funds between transactions; its **`execute(commands, inputs)` is permissionless** — anyone may run any command, including **`TRANSFER` (command `0x05`)**, which does `ERC20(token).safeTransfer(recipient, value)` from the router's own balance (`Payments.pay`, contracts_modules_Payments.sol:28-38) — safe only if the router actually holds the tokens it is told to send. **SCROLL** (`0xe51D3dE9b81916D383eF97855C271250852eC7B7`, unverified) is a **trap token**: its `balanceOf` returns **`type(uint256).max`** for the UniversalRouter address. `balanceOf(router)` was 0 at the start, but after the attacker pokes the token by routing a 1-wei `TRANSFER` through it, `balanceOf(router)` reads the full uint256 max while the router's actual holdings are still ~0.

Attack (Ethereum mainnet, block **19,971,610** (fork = attack block − 1), **2024-05-28**, tx `0x661505c39efe1174da44e0548158db95e8e71ce867d5b7190b9eabc9f314fe91`; attacker EOA `0x55Db954F0121E09ec838a20c216eABf35Ca32cDD`, contract `0x55f5aac4466eb9b7bbeee8c05b365e5b18b5afcc`; SCROLL/WETH Uni V2 pair `0xa718aa1b3f61C2b90A01aB244597816a7eE69fD2`):
1. pokes the token so `balanceOf(router)` reads `type(uint256).max`;
2. calls the permissionless `execute` with a `TRANSFER` command: "transfer 136,275,915 SCROLL from the router to the pair" — the token's transfer succeeds despite no real balance;
3. the pair believes it received a colossal SCROLL deposit; a single `pair.swap()` pulls the pool's entire **76.36 WETH (~$290K)** for free — no flash loan, no role, gas only.

**Loss: 76.36 WETH (~$290K).** Bug class: **malicious/trap ERC-20 (`balanceOf` returns `type(uint256).max`) draining a permissionless router via the public `TRANSFER` command**.

| Field | Value |
|---|---|
| Date | 2024-05-28 (block **19,971,610**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | SCROLL `0xe51D3dE9b81916D383eF97855C271250852eC7B7` (unverified) |
| Abused | UniversalRouter `0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD` |
| Victim pool | SCROLL/WETH pair `0xa718aa1b3f61C2b90A01aB244597816a7eE69fD2` |
| Attacker | EOA `0x55Db954F…2cDD` / contract `0x55f5aac4…afcc` |
| Attack tx | `0x661505c39efe1174da44e0548158db95e8e71ce867d5b7190b9eabc9f314fe91` |
| Loss | **+76.36 WETH** |
| Bug class | Trap-token `balanceOf` + router `TRANSFER` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SCROLL_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SCROLL_exp" (rewrite)

Fake `balanceOf(router) = MAX` → router `TRANSFER` 136M SCROLL to pair → `swap` → **76.36 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-SCROLL_exp` forks Ethereum at block **19,971,610**:

- PoC: +76.36 ETH (~$290K) (tx `0x661505c3…fe91`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
