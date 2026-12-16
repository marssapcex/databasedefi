# 2024-08 — Yodl Router (ETH): `transferFee(amount, feeBps, token, from, to)` is **public and unauthenticated** with every parameter attacker-controlled — with `from != address(this)` it is literally `transferFrom(from, to, amount * feeBps / 10000)`; set `feeBps = 10_000` and the attacker sweeps any standing allowance to the router: 47,809.36 USDC from 4 wallets

**Incident summary:** **`YodlRouter`** (`0xE3A0bc3483AE5a04DB7eF2954315133a6F7D228E`, Ethereum, Solidity v0.8.26, optimizer 1 run) is a payments router: a payer approves the router, calls `yodlWithToken(...)`, and the router does `TransferHelper.safeTransferFrom(token, msg.sender, receiver, amount)` internally (YodlTransferRouter.sol:135), optionally taking a fee. The fatal mistake: `AbstractYodlRouter` exposes a **`public`, unauthenticated** helper **`transferFee(amount, feeBps, token, from, to)`** (src_AbstractYodlRouter.sol:162-187) whose every parameter is attacker-controlled. When `from != address(this)` it does `TransferHelper.safeTransferFrom(token, from, to, fee)` with `fee = amount * feeBps / 10000` — in effect **`transferFrom(from, to, amount · feeBps / 10000)` with no caller check at all**. The intended caller is the router *itself* (from `yodlWithToken`); making it `public` instead of `internal` turned an internal accounting helper into an open `transferFrom` proxy over every allowance the router had ever been granted.

Attack (Ethereum mainnet, block **20,520,368**, **Aug 2024**, tx `0x54f659773dae6e01f83184d4b6d717c7f1bb71c0aa59e8c8f4a57c25271424b3`; attacker EOA `0xedee6379fe90bd9b85d8d0b767d4a6deb0dc9dcf`, contract `0x802cfff8d7cb27879e00496843bb69361ff09ab3`):
1. sets `from` = a wallet with an outstanding USDC allowance to the router (victims `0x5322…9Bb0`, `0xa7b7…916E`, `0x2c34…7881`, `0x96D0…6BF9`), `to` = attacker;
2. sets `feeBps = 10_000` so `fee = amount` — a **100% "fee"** — and `amount` = the victim's spendable balance;
3. repeats once per victim: **47,809.355551 USDC (~$47.8K)** swept (PoC header rounds to ~5k, on-chain drain ~$47.8K).

**Loss: 47,809.36 USDC (~$47.8K).** Bug class: **missing access control on a token-moving function + attacker-controlled `from`/`feeBps` (allowance-abuse / arbitrary-`transferFrom`)**.

| Field | Value |
|---|---|
| Date | Aug 2024 (block **20,520,368**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `YodlRouter` `0xE3A0bc3483AE5a04DB7eF2954315133a6F7D228E` (v0.8.26) |
| Victims | 4 EOAs with USDC approvals |
| Attacker | EOA `0xedee6379…9dcf` / contract `0x802cfff8…ab3` |
| Attack tx | `0x54f659773dae6e01f83184d4b6d717c7f1bb71c0aa59e8c8f4a57c25271424b3` |
| Loss | **47,809.355551 USDC** |
| Bug class | Public `transferFee` = open `transferFrom` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *YodlRouter_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "YodlRouter_exp" (rewrite)

`transferFee(victimBalance, 10_000, USDC, victim, attacker)` → 100% "fee" transferFrom × 4 victims.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-YodlRouter_exp` forks Ethereum at block **20,520,368**:

- PoC: **+47,809.355551 USDC** across 4 victims (tx `0x54f65977…424b3`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
