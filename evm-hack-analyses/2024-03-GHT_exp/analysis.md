# 2024-03 — GHT (ERC404): `transferFrom(from, to, amount)` **ignores the spender allowance** — anyone can move any holder's GHT — pull the pair's entire GHT reserve out, `sync()` to set `reserveGHT = 1`, send GHT back, `swap()` out all 15.4386 WETH

**Incident summary:** **`GHT`** (ERC1967 proxy `0x528e046ACfb52bD3f9c400e7A5c79A8a2c2863d0`, impl at `0x17dfb09194…`, Solidity **v0.8.4**, optimizer 1 run) is an **ERC404** token (ERC20 + ERC721 hybrid; whole-token transfers mirror to NFT id transfers). Its **`transferFrom(from, to, amount)` does not enforce the spender allowance** — anyone may move any holder's GHT to any recipient with no approval (the trace shows the attacker calling `GHT.transferFrom(pair, GHT, balance-1)` directly with no prior `approve`). That single primitive breaks a Uniswap V2 pair.

Attack (Ethereum mainnet, **Mar 7, 2024**, tx `0xd17266bcdf30cbcbd7d0b5a006f43141981aeee2e1f860f68c9a1805ecacbc68`; attacker EOA `0x096f0f03e4be68d7e6dd39b22a3846b8ce9849a3`, contract `0xcc5159b5538268f45afda7b5756fa8769ce3e21f`; GHT/WETH pair `0x706206EabD6A70ca4992eEc1646B6D1599259CAe`):
1. **pulls the pair's entire GHT reserve out** to the GHT token contract itself: the pair's real GHT balance drops from `387,833,652,370,923,809,808,350` to **`1`**;
2. **`pair.sync()`** — the pair adopts `1` as its new GHT reserve; `k = reserveGHT × reserveWETH` collapses from ~`6.0e42` to ~`1.54e19` while the **15.4386 WETH** side is untouched;
3. moves that same GHT back into the pair (`transferFrom(GHT, pair, amount)`), again permissionlessly — real balance restored, stored reserve still `1`;
4. **`pair.swap(0, 15.4386 WETH, attacker, "")`** — the attacker "pays" `3.878e23` GHT (balance − reserve) and receives the **entire WETH reserve**; the `K` check passes trivially because the GHT side is now over-collateralized ~`2.5e4`×.

**Loss: 15.4386 WETH (~$57K).** Bug class: **broken authorization in ERC20 `transferFrom` (permissionless spend of any holder's balance) compounded against an AMM `sync()` to collapse `k`**.

| Field | Value |
|---|---|
| Date | Mar 7, 2024 |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `GHT` proxy `0x528e046ACfb52bD3f9c400e7A5C79A8a2c2863d0` (v0.8.4) |
| Victim pool | GHT/WETH pair `0x706206EabD6A70ca4992eEc1646B6D1599259CAe` |
| Attacker | EOA `0x096f0f03…49a3` / contract `0xcc5159b5…e21f` |
| Attack tx | `0xd17266bcdf30cbcbd7d0b5a006f43141981aeee2e1f860f68c9a1805ecacbc68` |
| Loss | **+15.4386 WETH** |
| Bug class | Missing allowance check in `transferFrom` + `sync` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GHT_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GHT_exp" (rewrite)

Permissionless `transferFrom(pair → GHT)` → `sync` (reserve 1) → return GHT → `swap` out 15.4386 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-GHT_exp` forks Ethereum for 2024-03-07:

- PoC: pair GHT balance 387,833,652,370,923,809,808,350 → 1 → restored; **+15.4386 WETH** (tx `0xd17266bc…bc68`).
- Registry notes: classes `vuln/access-control/missing-auth`.
