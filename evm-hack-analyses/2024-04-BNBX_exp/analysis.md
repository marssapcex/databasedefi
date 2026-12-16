# 2024-04 — BNBX helper: a **public, unauthenticated function** (selector `0x11834d4c`, one `address` arg) does `BNBX.transferFrom(addr, msg.sender, BNBX.balanceOf(addr))` — iterate every wallet that granted the helper a max allowance and pull its whole BNBX to the caller: ~5 BNB

**Incident summary:** An unverified **BNBX helper/sweeper** contract (`0x389A9AE29fbE53cca7bC8B7a4d9D0a04078e1C24`, BSC; storage slot `0x0b` holds the BNBX token) exposes a **public, unauthenticated function** — selector `0x11834d4c`, one `address` argument — whose entire body is: `addr = calldata[0]; bal = BNBX.balanceOf(addr); BNBX.transferFrom(addr, msg.sender, bal)`. Presumably meant as a privileged collector for users who granted it an unlimited ERC-20 allowance, the function has **no access control** and sends the pulled tokens to **`msg.sender`**: any account can call it with a victim's address and take the victim's BNBX, provided the victim still holds an approval to the helper. Dozens of users had granted the helper a `type(uint256).max` allowance. (The **`BNBX`** token itself, `0xF662457774bb0729028EA681BB2C001790999999`, Solidity v0.8.23, is a normal taxed ERC20 with a 3% buy/sell fee and auto-swap, `_transfer` lines 822-883 — not the vulnerable component.)

Attack (BSC, block **38,230,509**, **Apr 27, 2024**, tx `0xea88dc6dbd81d09c572b5849e0d4508598edcf8f11c9a995cd8fe7e6c194f39e`; attacker EOA `0x123fa25c574bb3158ecf6515595932a92a1da510`, contract `0xe6e06030b33593d140f224fc1cdd1b8ffe99e50a`; BNBX/WBNB pair `0xAa3f145f854e12F1566548c01e74c1b9d98c634d`):
1. iterates over the helper's approvers, calling the function once per victim to harvest each one's full BNBX into the attacker contract;
2. sells the loot into the BNBX/WBNB pool;
3. PoC demonstrates against 10 sample victims: **+0.467231 WBNB**; the on-chain loop over the full approver set took **~5 BNB (~$2.8K)**.

**Loss: ~5 BNB (~$2.8K).** Bug class: **missing access control — public function performs `token.transferFrom(arbitraryAddress, msg.sender, …)`**.

| Field | Value |
|---|---|
| Date | Apr 27, 2024 (block **38,230,509**) |
| Chain / block | BSC |
| Vulnerable contract | BNBX helper `0x389A9AE29fbE53cca7bC8B7a4d9D0a04078e1C24` (unverified) |
| Token | `BNBX` `0xF662457774bb0729028EA681BB2C001790999999` |
| Drain pool | BNBX/WBNB pair `0xAa3f145f854e12F1566548c01e74c1b9d98c634d` |
| Attacker | EOA `0x123fa25c…a510` / contract `0xe6e06030…e50a` |
| Attack tx | `0xea88dc6dbd81d09c572b5849e0d4508598edcf8f11c9a995cd8fe7e6c194f39e` |
| Loss | **~5 BNB (PoC +0.467 WBNB)** |
| Bug class | Public `transferFrom` helper |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BNBX_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BNBX_exp" (rewrite)

Public helper selector `0x11834d4c` → `transferFrom(victim, caller, balance)` for each approver → sell BNBX.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-BNBX_exp` forks BSC at block **38,230,509**:

- PoC: 10 victims; **+0.467231 WBNB** (tx `0xea88dc6d…f39e`); on-chain ~5 BNB.
- Registry notes: classes `vuln/access-control/missing-auth`.
