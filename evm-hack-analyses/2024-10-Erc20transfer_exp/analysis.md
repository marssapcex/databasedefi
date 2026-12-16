# 2024-10 — Erc20transfer helper `0x43Dc…fAa` (ETH): public, unauthenticated `erc20TransferFrom(token, to, from, amount)` — and when **`amount == 0` it substitutes `balanceOf(from)`** ("take it all") — so any address that ever approved this helper can be swept by anyone: call it on a victim with unlimited USDC approval: 14,773.35 USDC

**Incident summary:** `0x43Dc865E916914FD93540461FdE124484FBf8fAa` (Ethereum mainnet, **unverified**) is a public "transfer helper"/relayer-style contract exposing `erc20TransferFrom(address token, address to, address from, uint256 amount)` (selector `0x0a1b0b91`) with **no access control whatsoever** — it blindly forwards `token.transferFrom(from, to, amount)` on the caller's behalf. As a "convenience" feature, when **`amount == 0`** it reads the victim's full balance and substitutes it: `if (amount == 0) { amount = IERC20(token).balanceOf(from); require(amount > 0, "balance is 0"); } require(IERC20(token).transferFrom(from, to, amount), "transferFrom failed");` — so a single call pulls the **entire balance**. Any address that has approved this contract (USDC, USDT, …) can have its tokens swept by anyone who calls `erc20TransferFrom`, choosing `from` (victim), `to` (themselves), and `amount = 0`. (It also exposes a `permit`-then-transfer helper at `0x0e0c24c9`.)

Attack (Ethereum mainnet, block **21,019,772** (PoC forks 21,019,771), **2024-10-22**, tx `0x7f2540af4a1f7b0172a46f5539ebf943dd5418422e4faa8150d3ae5337e92172`; attacker EOA `0xFDe0d1575Ed8E06FBf36256bcdfA1F359281455A`, contract `0x6980a47beE930a4584B09Ee79eBe46484FbDBDD0`):
1. calls `erc20TransferFrom(USDC, attacker, 0x3DADf003AFCC96d404041D8aE711B94F8C68c6a5, 0)`;
2. the helper substitutes the victim's full balance and executes `USDC.transferFrom(victim → attacker, 14,773.35e6)` (`USDC` `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`);
3. one call from a brand-new contract takes the victim's entire **14,773.35 USDC ($14,773.35)**.

**Loss: $14,773.35 USDC.** Bug class: **missing access control + missing approval/ownership check on a public `transferFrom` wrapper (approval-phishing harvest)**.

| Field | Value |
|---|---|
| Date | 2024-10-22 (block **21,019,772**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | transfer helper `0x43Dc865E916914FD93540461FdE124484FBf8fAa` (unverified) |
| Victim | `0x3DADf003AFCC96d404041D8aE711B94F8C68c6a5` |
| Drained token | USDC `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` |
| Attacker | EOA `0xFDe0d157…455A` / contract `0x6980a47b…DD0` |
| Attack tx | `0x7f2540af4a1f7b0172a46f5539ebf943dd5418422e4faa8150d3ae5337e92172` |
| Loss | **14,773.35 USDC** |
| Bug class | Public `transferFrom` wrapper, `amount==0` → all |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Erc20transfer_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Erc20transfer_exp" (rewrite)

`erc20TransferFrom(USDC, attacker, victim, 0)` → helper takes full balance via victim's approval.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-Erc20transfer_exp` forks Ethereum at block **21,019,771**:

- PoC: **14,773.35 USDC** drained (tx `0x7f2540af…2172`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
