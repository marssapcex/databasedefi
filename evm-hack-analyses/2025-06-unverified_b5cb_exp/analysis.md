# 2025-06 — "b5cb0555" forwarder (BSC): a treasury trusts its forwarder `0xB5CB…4a87` as the ONLY allowed caller, but the forwarder **has no access control** — its dispatcher falls through unknown selectors into a generic permissionless multicall (`CALL`/`DELEGATECALL`) — call `printMoney()` to make the forwarder have the treasury `transferToken(all, attacker)`: ~$35.3K

**Incident summary:** Two contracts share the `b5cb0555` vanity family on BSC: a **treasury** `0xB5CB0555A1D28C9DfdbC14017dae131d5c1cc19c` that holds the protocol's tokens (WBNB, ETH, stables, BTCB) and guards its token-moving function so it can **only be called by one address** (`0x3801410dcea87efa2141ecc866ecad5e020028dc`), and a **forwarder** `0xB5CB0555c4A333543DbE0b219923C7B3e9D84a87` that the treasury *trusts* as that address. **The fatal flaw: the forwarder itself has no access control** — its selector dispatcher falls through every unknown selector (including attacker-chosen **`printMoney()` = `0x94655f2b`**) into a **generic, permissionless "execute these calls on these targets" multicall over `CALL`/`DELEGATECALL`**. Anyone can make the forwarder issue arbitrary calls, and because the treasury trusts it, those calls can instruct the treasury to transfer out all its funds. Missing access control / broken logic / unsafe external call — a **confused deputy**.

Attack (BSC, block **52,052,680** (forked 52,052,679), **Wed 25 Jun 2025 03:48:58 UTC**, tx `0x8c026c3939f7e2d0376d13e30859fa918a5a567348ca1329836df88bef30c73e`; other txs `0x7708aaed…1f44`, `0xf9025e31…d6ff`; attacker EOA `0xd5c6f3B71bCcEb2eF8332bd8225f5F39E56A122c`, contract `0x7C2565b563E057D482be2Bf77796047E5340C57a`):
1. calls the forwarder's fall-through execute with `targets = [treasury, helper]`, `data = [treasury.transferToken(token, fullBalance, attacker), helper.noop()]`;
2. repeats for **seven tokens** — each drains the treasury's full balance to the attacker EOA:
   **22.49 WBNB + 1.51 ETH + 5,713.6 USDT + 4,253.6 TUSD + 0.032 BTCB + 2,028.1 USDC + 1,523.8 FDUSD ≈ $35,296** this tx; **~$2M campaign** across repeated runs / multiple cloned victim contracts. No flash loan, no price manipulation, no capital.

**Loss: ~$35.3K this tx (~$2M campaign).** Bug class: **missing access control / confused-deputy — an unguarded arbitrary-call forwarder is trusted by the fund-holding contract**.

| Field | Value |
|---|---|
| Date | 2025-06-25 (block **52,052,680**) |
| Chain / block | BSC |
| Vulnerable contract (forwarder) | `0xB5CB0555c4A333543DbE0b219923C7B3e9D84a87` (unverified) |
| Drained treasury | `0xB5CB0555A1D28C9DfdbC14017dae131d5c1cc19c` |
| Attacker | EOA `0xd5c6f3B7…122c` / contract `0x7C2565b5…C57a` |
| Attack tx | `0x8c026c3939f7e2d0376d13e30859fa918a5a567348ca1329836df88bef30c73e` |
| Loss | **≈ $35,296 this tx (~$2M campaign)** |
| Bug class | Confused-deputy forwarder |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-unverified_b5cb_exp/unverified_b5cb_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_b5cb_exp" (rewrite)

Call unguarded forwarder fall-through → treasury trusts forwarder → `transferToken(token, fullBalance, attacker)` ×7 → ~$35.3K.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-unverified_b5cb_exp` forks BSC at block **52,052,679**:

- PoC: 22.49 WBNB + 1.51 ETH + 5,713.6 USDT + 4,253.6 TUSD + 0.032 BTCB + 2,028.1 USDC + 1,523.8 FDUSD; **≈ $35,296** (tx `0x8c026c39…c73e`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/dependency/unsafe-external-call`.
