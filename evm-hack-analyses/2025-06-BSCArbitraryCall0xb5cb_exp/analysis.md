# 2025-06 — BSC MEV vault `0xB5CB…e1B0`: admin authorized a helper (`0xB5CB…4a87`) that **exposes a public fallback/open entry** — call it to make the vault execute its privileged transfer `0x0243f5a2(vToken, amount, recipient, …)` and ship the vault's whole Venus inventory to you: ~$1.1M first tx, ~$2M campaign

**Incident summary:** A Venus-integrated MEV/strategy vault at `0xB5CB0555C0C51e603eaD62C6437dA65372e4E1B0` (BSC) gates sensitive operations — including vToken transfers via selector **`0x0243f5a2`** — behind `isAuthorized`. Days before the drain, the admin called `authorize(helper)` on the helper `0xB5CB0555c4A333543DbE0b219923C7B3e9D84a87` (authorize tx `0x0c510ce3…8e42`). **The helper is not a tightly scoped adapter**: its public surface (fallback / open entry) lets any external caller trigger the vault's privileged `0x0243f5a2`, which does `vToken.transfer(attackerChosenRecipient, amount)` for the vault's Venus inventory (vUSDT, vUSDC, vETH, vBTC, …) — effectively arbitrary call into an access-controlled target (missing auth + unsafe external call).

Attack (BSC, block **52,052,493** (fork 52,052,492), **~Jun 25, 2025**, tx `0x7708aaedf3d408c47b04d62dac6edd2496637be9cb48852000662d22d2131f44`; attacker EOA `0xd5c6f3B71bCcEb2eF8332bd8225f5F39E56A122c`, create `0xC269cd69CcCB1BBEDB44f93c612905219F424c11`):
1. deploys the attacker via CREATE and in the constructor, for each vToken: reads `vToken.balanceOf(vault)`;
2. calls the authorized helper;
3. helper → vault `0x0243f5a2(vToken, amount, attacker, …)`;
4. vault transfers its full vToken balance to the attacker;
5. **~$1.1M** in the first tx; campaign **~$2M** across follow-ups (TenArmor).

**Loss: ~$1.1M first tx (~$2M campaign).** Bug class: **privileged vault transfer callable via an authorized helper with a public entry/fallback — effectively arbitrary call into an access-controlled target**.

| Field | Value |
|---|---|
| Date | ~2025-06-25 (block **52,052,493**) |
| Chain / block | BSC |
| Vulnerable vault | `0xB5CB0555C0C51e603eaD62C6437dA65372e4E1B0` |
| Authorized helper | `0xB5CB0555c4A333543DbE0b219923C7B3e9D84a87` |
| Attacker | EOA `0xd5c6f3B7…122c` / create `0xC269cd69…4c11` |
| Attack tx | `0x7708aaedf3d408c47b04d62dac6edd2496637be9cb48852000662d22d2131f44` |
| Loss | **~$1.1M first tx (~$2M campaign)** |
| Bug class | Helper arbitrary-call drain |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-BSCArbitraryCall0xb5cb_exp/BSCArbitraryCall0xb5cb_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BSCArbitraryCall0xb5cb_exp" (rewrite)

Authorized helper's public fallback → vault `0x0243f5a2(vToken, bal, attacker)` → all Venus vTokens out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-BSCArbitraryCall0xb5cb_exp` forks BSC at block **52,052,492**:

- PoC: reads each `vToken.balanceOf(vault)` and drains; **~$1.1M first tx** (tx `0x7708aaed…1f44`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
