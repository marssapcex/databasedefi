# 2024-03 — ParaSwap `AugustusV6`: `uniswapV3SwapCallback` is **public with no access control** — call it directly with crafted callback data and the router pays attacker-specified amounts out of users' standing approvals: drain 21,382.11 OPSEC (~10 WETH) from one victim

**Incident summary:** ParaSwap's **AugustusV6** router (`0x00000000FdAC7708D0D360BDDc1bc7d097F47439`, Solidity 0.8.22) implements Uniswap V3's **`uniswapV3SwapCallback`** as a **public** function with **no access control** — anyone can invoke it directly instead of only being called back by a V3 pool. Combined with the router's design of spending users' **pre-approved** tokens (users granted `OPSEC.approve(AugustusV6, …)` and never revoked), a permissionless callback invocation lets the attacker drive a transfer of an approved victim's tokens to themselves.

Attack (Ethereum mainnet, block **19,470,560**, **Mar 26, 2024**, tx `0x35a73969f582872c25c96c48d8bb31c23eab8a49c19282c67509b96186734e60`; attacker EOA `0xfde0d1575ed8e06fbf36256bcdfa1f359281455a` — whitehat, contract `0x6980a47bee930a4584b09ee79ebe46484fbdbdd0`; victim example `0x0cc396F558aAE5200bb0aBB23225aCcafCA31E27` with 24,000 OPSEC approved):
1. calls the public `uniswapV3SwapCallback` with crafted `data` encoding the victim's approval;
2. the router pulls/sends the victim's OPSEC to the attacker: **21,382.11 OPSEC ≈ 10 WETH** from one victim;
3. live incident loss ~**$24K**, recovered by whitehats.

**Loss: ~$24K (~10 WETH PoC).** Bug class: **missing access control on a swap-callback entry point (permissionless callback hijack / approved-fund abuse)**.

| Field | Value |
|---|---|
| Date | Mar 26, 2024 (block **19,470,560**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `AugustusV6` `0x00000000FdAC7708D0D360BDDc1bc7d097F47439` (0.8.22) |
| Victim | OPSEC holders who approved AugustusV6 |
| Attacker | EOA `0xfde0d157…455a` (whitehat) / contract `0x6980a47b…bdd0` |
| Attack tx | `0x35a73969f582872c25c96c48d8bb31c23eab8a49c19282c67509b96186734e60` |
| Loss | **~$24K (PoC +10 WETH)** |
| Bug class | Public swap callback hijack |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Paraswap_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Paraswap_exp" (rewrite)

Public `uniswapV3SwapCallback` → crafted data uses victim approval → 21,382.11 OPSEC (~10 WETH).

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-Paraswap_exp` forks Ethereum at block **19,470,560**:

- PoC: one victim, 21,382.11 OPSEC ≈ 10 WETH (tx `0x35a73969…4e60`).
- Registry notes: classes `vuln/access-control/missing-auth`.
