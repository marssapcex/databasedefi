# 2024-07 — MEV Bot `0xDd7c…3685` (ETH): its `uniswapV3SwapCallback` authenticates the caller by re-deriving the pool from the **`factory` and init-code-hash read out of attacker-supplied callback `data`** — pick your own CREATE2 deployer and codehash, deploy `Money` at exactly that address, call the callback, and the bot does `transferFrom(victim, msg.sender, amount)` against a third bot's unlimited approvals: 3.481 WETH + 4,021.32 USDT + 3,023.95 USDC (~$19K)

**Incident summary:** `0xDd7c2987686B21f656F036458C874D154A923685` (Ethereum mainnet, unverified, ~v0.8.x) is a Uniswap-V3-style MEV/arbitrage bot; selector `0xfa461e33` (`uniswapV3SwapCallback(int256,int256,bytes)`) is routed to the same handler as `0xfa483e72`. The standard way a V3 integrator authenticates a callback is to **derive the pool address with CREATE2** (`keccak256(0xff ‖ factory ‖ keccak(token0,token1,fee) ‖ POOL_INIT_CODE_HASH)`) and require `msg.sender == derivedPool`. **This bot got the check backwards: it reads `factory` and the init-code `hash` straight out of the attacker-supplied callback `data`** instead of hard-coded constants. So the attacker picks `factory = <their own CREATE2 deployer>` and `codehash = keccak(<their own contract's creation code>)`, CREATE2-deploys their contract `Money` at exactly the pool address the bot will re-derive from those attacker-chosen values, and calls `uniswapV3SwapCallback` directly from it: the bot re-derives `derivedPool == msg.sender` — and the check passes. Believing it is settling a real swap, the bot executes `token.transferFrom(victim, msg.sender, amount)` against **another bot** (`0x0000000000E715268E0fe41ced1dd101Fc696355`) that had granted this bot **unlimited approvals** for WETH, USDT and USDC.

Attack (Ethereum mainnet, fork block **20,367,788**, **2024-07-23**, tx `0x53334c36502bd022bd332f2aa493862fd8f722138d1989132a46efddcc6b04d4`; attacker EOA `0x98250d30aed204e5cbb8fef7f099bc68dbc4b896`, contract `0xe10b2cfa421d0ecd5153c7a9d53dad949e1990dd`, created `0x8a2F54B649d22BFd2A6bA23ADAb7DFD2d72EED9f`):
1. sets `factory`/`codehash` in callback data and CREATE2-deploys the attack contract at the derived address;
2. calls the bot's `uniswapV3SwapCallback` — caller check passes;
3. repeats the trick three times, once per token: drains **3.481 WETH + 4,021.32 USDT + 3,023.95 USDC ≈ $19,037** (~$18K per header) — no flash loan, no capital, pure forged caller identity.

**Loss: ~$19K.** Bug class: **broken caller authentication — the Uniswap-V3 swap-callback pool check is derived from attacker-controlled factory + init-code-hash**.

| Field | Value |
|---|---|
| Date | 2024-07-23 (fork block **20,367,788**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MEV bot `0xDd7c2987686B21f656F036458C874D154A923685` (unverified) |
| Victim | MEV bot `0x0000000000E715268E0fe41ced1dd101Fc696355` |
| Attacker | EOA `0x98250d30…b896` / contract `0xe10b2cfa…90dd` |
| Attack tx | `0x53334c36502bd022bd332f2aa493862fd8f722138d1989132a46efddcc6b04d4` |
| Loss | **3.481 WETH + 4,021.32 USDT + 3,023.95 USDC (~$19K)** |
| Bug class | Forgeable V3 callback auth |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MEVbot_0xdd7c_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MEVbot_0xdd7c_exp" (rewrite)

Attacker-controlled factory+codehash → CREATE2 contract == "pool" → callback passes → drain approvals of victim bot.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-MEVbot_0xdd7c_exp` forks Ethereum at block **20,367,788**:

- PoC: 3.481 WETH + 4,021.32 USDT + 3,023.95 USDC ≈ **$19,037** (tx `0x53334c36…04d4`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
