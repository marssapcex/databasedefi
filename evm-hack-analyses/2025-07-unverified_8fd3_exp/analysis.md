# 2025-07 — unverified proxy `0x8Fd3d01C` (BSC): its signature check accepts a signed message that binds **only the recipient and a 5-minute window** — not the victim, token, amount, or a nonce — so replay/mismatch lets a caller pull a victim's 502.42 USDT

**Incident summary:** The unverified implementation `0x8Fd3d01Cc65eA0E4dFFFde7Ec8159Dc99a177f0A` (reached via a proxy, BSC chainId 56) validates claims/withdrawals with a **recipient-only signature**: the signed message covers a **5-minute deadline and the recipient only** — it does **not bind the victim account, the token address, the amount, or a per-user nonce**. So any signature can be replayed/repurposed (different victim, token, amount within the window), letting the attacker drain a victim's balance. Signature-validation / signature-replay / missing-validation bug.

Attack (BSC, fork block **54,350,435**, **July 2025**, tx `0xf2eeaa87a049fb914dfe8c9f1a878fa9a3aab78688107844794dacd5ada99563`; attacker EOA `0x0BAD002980a744CA944f380B2007Ff9f6C31A4Ba`, contract `0x90f21de8D1a25f6451ea5232C5B646a782Aa9cf0`):
1. obtains/uses a signature valid for its own recipient address (within the 5-minute window);
2. calls the proxy with the signed message but a victim/amount of its choosing — the contract's validation binds neither, so it accepts;
3. drains the victim's **502.42 USDT** (502.420508729654666584) (the on-chain attack tx drained the victim).

**Loss: 502.42 USDT.** Bug class: **recipient-only signature — signed 5-min/recipient message did not bind victim, token, amount, or nonce**.

| Field | Value |
|---|---|
| Date | July 2025 (fork block **54,350,435**) |
| Chain / block | BSC |
| Vulnerable contract | unverified impl `0x8Fd3d01Cc65eA0E4dFFFde7Ec8159Dc99a177f0A` (via proxy) |
| Attacker | EOA `0x0BAD0029…A4Ba` / contract `0x90f21de8…9cf0` |
| Attack tx | `0xf2eeaa87a049fb914dfe8c9f1a878fa9a3aab78688107844794dacd5ada99563` |
| Loss | **502.42 USDT** |
| Bug class | Unbound signature replay |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-unverified_8fd3_exp/unverified_8fd3_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_8fd3_exp" (rewrite)

Signature binds only recipient + 5-min window → replay with arbitrary victim/amount → 502.42 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-unverified_8fd3_exp` forks BSC at block **54,350,435**:

- PoC: **502.420508729654666584 USDT** drained (tx `0xf2eeaa87…9563`).
- Registry notes: classes `vuln/auth/signature-validation · vuln/auth/signature-replay · vuln/logic/missing-validation`.
