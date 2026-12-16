# 2023-10 — Astrid Protocol: `withdraw()` validates the `_restakedTokenAddress` argument only with `extcodesize > 0`, never against its issued-token whitelist, and reads `stakedTokenAddress()` from the supplied token — deploy a fake receipt token that returns real stETH/rETH/cbETH and a full-balance `scaledBalanceToBalance`, then `withdraw` + `claim`: 127.797 ETH (~$228.6K)

**Incident summary:** **`AstridProtocol`** (impl `0x4d5b…79E0C` behind proxy `0xbAa87546cF87b5De1b0b52353A86792D40b8BA70`, Solidity v0.8.18, opt 1) is an EigenLayer liquid-restaking front-end. `deposit(stakedToken, amount)` is properly gated (`require(stakedTokenMapping.whitelisted)` at line 382) — but **`withdraw(restakedToken, amount)`** validates its `_restakedTokenAddress` argument **only** with `Utils.contractExists()` (`extcodesize > 0`, line 406; Utils.sol:29-35), never that the token is one Astrid issued, and derives the *staked* asset to pay out by asking the supplied token for its `stakedTokenAddress()` (lines 457, 489).

Attack (Ethereum mainnet, fork block **18,448,167**, **27 October 2023**, tx `0x8af9b5fb3e2e3df8659ffb2e0f0c1f4c90d5a80f4f6fccef143b823ce673fb60`; attacker EOA `0x792ec27874e1f614e757a1ae49d00ef5b2c73959`, contract `0xb2e855411f67378c08f47401eacff37461e16188`):
1. deploys a **fake ERC20** (PoC `Astrid_exp.sol:15-75`) whose `stakedTokenAddress()` returns the **real** stETH/rETH/cbETH address and whose `scaledBalanceToBalance(...)` returns the entire balance Astrid holds of that staked token;
2. `withdraw(fakeToken, balance)` locks the worthless fake token and creates a withdrawal request whose `claimableStakedTokenAmount` equals Astrid's **full real balance**;
3. `claim()` transfers that real balance to the attacker; repeats for all three tokens (the "burn" operates on the fake token);
4. unwinds to **127.797499079942863578 ETH** — 64.176 stETH + 39.166 rETH + 20.0004 cbETH, **+127.797 ETH (~$228.6K)** — zero capital.

**Loss: ~$228.6K (127.797 ETH).** Bug class: **missing token whitelist validation → forged-token withdrawal / arbitrary asset drain**.

| Field | Value |
|---|---|
| Date | October 27, 2023 (fork block **18,448,167**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `AstridProtocol` impl `0x4d5b…79E0C` proxy `0xbAa87546cF87b5De1b0b52353A86792D40b8BA70` (v0.8.18, opt 1) |
| Drained assets | 64.176 stETH + 39.166 rETH + 20.0004 cbETH |
| Attacker | EOA `0x792ec278…3959` / contract `0xb2e85541…6188` |
| Attack tx | `0x8af9b5fb3e2e3df8659ffb2e0f0c1f4c90d5a80f4f6fccef143b823ce673fb60` |
| Loss | **127.797 ETH (~$228.6K)** |
| Bug class | Fake receipt-token `withdraw()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Astrid_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Astrid_exp" (rewrite)

Fake restaked token → `stakedTokenAddress()` returns real LST → `withdraw`/`claim` full balance ×3 → **127.797 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-Astrid_exp` forks Ethereum at block **18,448,167**:

- PoC: 64.176 stETH + 39.166 rETH + 20.000 cbETH → **127.797499079942863578 ETH** (tx `0x8af9b5fb…fb60`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/logic/missing-check · vuln/access-control/fake-account-substitution`.
