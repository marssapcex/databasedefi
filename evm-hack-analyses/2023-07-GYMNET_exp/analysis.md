# 2023-07 — GYM Network: `GymRouter`'s `swap…SupportingFeeOnTransferTokens` pulls the input from the **`to` recipient** instead of `msg.sender` — pass `to = victim` and force-sell the victim's whole GYMNET through an attacker-owned pool: +117,193.51 GYMNET from 18 approvers

**Incident summary:** The deployed **`GymRouter`** (proxy `0x6b869795937DD2B6F4E03d5A0Ffd07A8AD8c095B`, buggy implementation `0x177DD7202eb9AE5154fDf3006F8aE93DcB3b45e9`, Solidity v0.8.15, opt 200) had its `swap…SupportingFeeOnTransferTokens` family pull input tokens from the **`to`** address (the swap recipient) rather than **`msg.sender`**. Because the router is a public, shared spender that GYM users had already approved, anyone could call it with `amountIn = victim.balanceOf(GYMNET)` and `to = victim`, force-selling **any victim's** GYMNET against the victim's pre-existing allowance.

Attack (BSC, block **30,448,986**, July 2023, tx `0x7fe96c00880b329aa0fcb00f0ef3a0766c54e13965becf9cc5e0df6fbd0deca6`; attacker EOA `0x97eace4702217c1fea71cf6b79647a8ad5ddb0eb`, contract `0xb8f83f38e262f28f4e7d80aa5a0216378e92baf2`; token GYMNET proxy `0x0012365F0a1E5F30a5046c680DCB21D07b15FcF7`, impl `0x843146cD…E144`):
1. **flash-borrows 1,010,000 GYMNET** (from another GYMNET pair) and **seeds a brand-new GYMNET/fakeUSDT PancakeSwap pool** with it (`fakeUSDT` attacker-deployed) — sole LP;
2. for each of **18 victims** (prior approvers), calls the router with `to = victim`: the router pulls the victim's entire GYMNET balance into the attacker's pool and hands the victim near-worthless `fakeUSDT`;
3. **removes liquidity** — sole LP reclaims the original 1,010,000 GYMNET plus the victims' drained GYMNET; attacker nets **+117,193.51 GYMNET** (~151k GYMNET of user funds dumped into the attacker pool; USD "unclear").

**Loss: ~151k GYMNET across 18 victims (attacker net +117,193.51 GYMNET).** Bug class: **wrong `transferFrom` source address — router spends the recipient's allowance instead of the caller's**.

| Field | Value |
|---|---|
| Date | July 2023 (block **30,448,986**) |
| Chain / block | BSC |
| Vulnerable contract | `GymRouter` proxy `0x6b869795937DD2B6F4E03d5A0Ffd07A8AD8c095B` (impl `0x177DD720…45e9`, v0.8.15) |
| Token | GYMNET `0x0012365F0a1E5F30a5046c680DCB21D07b15FcF7` |
| Victims | 18 GYMNET holders who approved the router |
| Attacker | EOA `0x97eace47…b0eb` / contract `0xb8f83f38…baf2` |
| Attack tx | `0x7fe96c00880b329aa0fcb00f0ef3a0766c54e13965becf9cc5e0df6fbd0deca6` |
| Loss | **+117,193.51 GYMNET** |
| Bug class | Router pulls from `to` instead of `msg.sender` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GYMNET_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GYMNET_exp" (rewrite)

`to = victim` → router spends victim's allowance → dumps GYMNET into attacker pool → removeLiquidity → **+117,193.51 GYMNET**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-GYMNET_exp` forks BSC at block **30,448,986**:

- PoC: 1,010,000 GYMNET flash → fake pool → 18 victim force-sells → remove liquidity → **+117,193.51 GYMNET** (tx `0x7fe96c00…dca6`).
- Registry notes: classes `vuln/logic/wrong-condition · vuln/access-control/missing-auth`.
