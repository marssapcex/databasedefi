# 2025-02 — GMT7 Helper (BSC): an unverified trading-bot contract exposes `transferBnb(address[])`, `buyTokenAmount(uint256)`, `robotSell2me(uint256)` as **fully permissionless** while it holds USDT and an effectively-infinite PancakeRouter approval — call its buy/sell/transfer functions with attacker recipients: 16.75 BNB

**Incident summary:** **GMT7** (`0xF1a895976D7916F4C38cE0bb1EA2945448888888`) is a low-liquidity BEP-20 traded against USDT (`0x55d398326f99059fF775485246999027B3197955`) in PancakeSwap V2 pair `0x5317545A…3006`. The project also deployed a "robot" helper contract **`0x9AD90EEAb3CAFF64A762CB40387eE1Bb18BD31E3`** (unverified): it holds USDT and GMT7, owns the swap orders (the PancakeRouter `transferFrom`s the helper), pre-approved the router for ~`uint256.max/3` (`9999999999999999999999999999999999999999955955000000000000000000`), and exposes three external functions used by the exploit: **`transferBnb(address[])`**, **`buyTokenAmount(uint256)`**, **`robotSell2me(uint256)`** — internal operator helpers with **no access control whatsoever** (missing auth / missing modifier + zero-slippage swaps).

Attack (BSC, block **46,497,384**, **Feb 2025**, tx `0x5eb225ce9fb2c7a169e1736eb3b2bf2b6a5843839dd84cdcf6fe2ab0577ae21f`; attacker EOA `0x0A4125690753b6Cc82cAdbCa0f0899eb2025acB0`, contract `0x8EA93821691BB9Ec2cE0b4EDaCd920e9025779E4`):
1. calls `transferBnb([attacker])` to confirm the helper routes output to arbitrary recipients;
2. calls `buyTokenAmount(3023)` to force the helper to buy with its own funds;
3. calls `robotSell2me(...)` / `transferBnb` to sweep the proceeds;
4. attacker contract starts with **0 BNB** and ends with **16.791444737752979201 BNB** — **16.75 BNB (~$10.1K)**; no flash loan needed (the helper itself was the capital).

**Loss: 16.75 BNB (~$10.1K).** Bug class: **a privileged trading-bot helper exposed `buyTokenAmount`, `robotSell2me`, `transferBnb` as fully permissionless external functions while it held USDT and an effectively-infinite router allowance**.

| Field | Value |
|---|---|
| Date | Feb 2025 (block **46,497,384**) |
| Chain / block | BSC |
| Vulnerable contract | GMT7 Helper `0x9AD90EEAb3CAFF64A762CB40387eE1Bb18BD31E3` (unverified) |
| Token | GMT7 `0xF1a895976D7916F4C38cE0bb1EA2945448888888` |
| Attacker | EOA `0x0A412569…acB0` / contract `0x8EA93821…79E4` |
| Attack tx | `0x5eb225ce9fb2c7a169e1736eb3b2bf2b6a5843839dd84cdcf6fe2ab0577ae21f` |
| Loss | **16.75 BNB (~$10.1K)** |
| Bug class | Permissionless bot helper |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-GMT7_exp/GMT7_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "GMT7_exp" (rewrite)

`transferBnb([attacker])` → `buyTokenAmount(3023)` → `robotSell2me` → sweep helper's funds: 16.75 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-GMT7_exp` forks BSC at block **46,497,384**:

- PoC: helper 0 BNB → attacker 16.791444737752979201 BNB (**16.75 BNB** drain; tx `0x5eb225ce…e21f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/defi/slippage`.
