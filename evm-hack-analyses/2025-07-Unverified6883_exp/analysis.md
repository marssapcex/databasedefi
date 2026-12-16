# 2025-07 — unverified `0x6883Fe4D` (ETH): its `uniswapV2Call` flash-swap callback **honours a callback from any address it treats as a "pair"** and routes an attacker-specified `paymentAmount` of its own WETH — borrow 0.1 WETH via a genuine pair, create a fake pair, call the victim's callback: 0.2676 WETH (~$1,007)

**Incident summary:** The victim `0x6883Fe4D2EE50941b80b41b8F7F9BF2561D844Cc` (Ethereum, unverified) is a swap helper/router implementing the UniswapV2 flash-swap callback **`uniswapV2Call`**. When invoked, it decodes an attacker-supplied payload (`VictimCallbackPayload`: `token0/token1/amount0/amount1/paymentAmount/paymentTo/receiver` plus a path) describing a multi-hop swap and **pays the specified `paymentAmount` to `paymentTo`** — **but it never validates that `msg.sender` is a genuine UniswapV2 pair**. So any address the victim treats as a "pair" can call its callback and make it ship its own WETH (missing validation / missing auth / slippage).

Attack (Ethereum mainnet, fork block **23,002,633**, **July 2025**, tx `0x6fb78c7737463ea39a23159dd8496c178106b4ee657f2fb6fcb628240c39cd2e`; attacker EOA `0x87c6D33808F10348Cd9a4Cd825f25BE341d7bA2d`, contract `0x46bBB647B61560432b58eCBa6Bd048D691701D82`):
1. borrows a tiny amount of WETH through the genuine DAI/WETH pair's flash swap (`uniswapV2Call` to the attacker's own contract);
2. uses the borrowed 0.1 WETH + an unlimited-mint attacker token to seed a **brand-new pair** (its own contract/pair);
3. calls the victim's `uniswapV2Call` with a crafted payload → the victim pays **0.267592 WETH (~$1,006.89)** of its own treasury to the attacker;
4. permissionless: inputs are gas, the flash-loaned 0.1 WETH, and the fake token.

**Loss: ~$1,006.89 (0.267592 WETH).** Bug class: **the victim's `uniswapV2Call` honours a callback from any address it treats as a "pair" and routes an attacker-specified `paymentAmount` of its own WETH**.

| Field | Value |
|---|---|
| Date | July 2025 (fork block **23,002,633**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `0x6883Fe4D2EE50941b80b41b8F7F9BF2561D844Cc` (unverified) |
| Attacker | EOA `0x87c6D338…7bA2d` / contract `0x46bBB647…1D82` |
| Attack tx | `0x6fb78c7737463ea39a23159dd8496c178106b4ee657f2fb6fcb628240c39cd2e` |
| Loss | **0.267592 WETH (~$1,006.89)** |
| Bug class | Fake-pair callback hijack |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-Unverified6883_exp/Unverified6883_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Unverified6883_exp" (rewrite)

Borrow 0.1 WETH → seed fake pair with mintable token → call victim `uniswapV2Call` → victim pays 0.2676 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-Unverified6883_exp` forks Ethereum at block **23,002,633**:

- PoC: **0.267592 WETH (~$1,006.89)** (tx `0x6fb78c77…cd2e`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/access-control/missing-auth · vuln/defi/slippage`.
