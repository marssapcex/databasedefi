# 2026-07 — ProToken: Pro Token: transfer-hook reward-swap self-dealing drains the pair

**Incident summary:** The Pro token's transfer logic auto-processes a reward on transfers involving a registered player: it swaps Pro into USDT through the USDT/Pro pair and forwards that USDT straight to an attacker-controlled winner address. By looping a dust Pro transfer out of an attacker player clone, the helper repeatedly triggers the reward swap, each pass shipping USDT out of the pair to the attacker until the pair's USDT reserve is drained (~605K USDT per tx; ~$8.2M cumulative over ~13 txs). Any address can register as a player and drive the loop - nothing is privileged. The Pro token's transfer logic auto-processes a reward on transfers involving a registered player: it swaps Pro into USDT through the USDT/Pro pair and forwards that USDT straight to an attacker-controlled winner address. By looping a dust Pro transfer out of an attacker player clone, the helper repeatedly triggers the reward swap, each pass shipping USDT out of the pair to the attacker until the pair's USDT reserve is drained (~605K USDT per tx; ~$8.2M cumulative over ~13 txs). Any address can register as a player and drive the

**Loss: ~605K USDT (~$8.2M cumulative).** Bug class: **vuln/logic · vuln/access-control**.

| Field | Value |
|---|---|
| Date | Jul 2026 (BNB Chain) |
| Chain / block | BNB Chain |
| Vulnerable contract | 0xce01759b… (Finding #2026: ProToken) |
| Loss | ~605K USDT (~$8.2M cumulative) |
| Bug class | vuln/logic · vuln/access-control |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-ProToken_exp/2026-07-ProToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-ProToken_exp" (rewrite)

The Pro token's transfer logic auto-processes a reward on transfers involving a registered player: it swaps Pro into USDT through the USDT/Pro pair and forwards that USDT straight to an attacker-controlled winner address. By looping a dust Pro transfer out of an attacker player clone, the helper repeatedly triggers the reward swap, each pass shipping USDT out of the pair to the attacker until the pair's USDT reserve is drained (~605K USDT per tx; ~$8.2M cumulative over ~13 txs). Any address can register as a player and drive the loop - nothing is privileged. The Pro token's transfer logic auto-processes a reward on transfers involving a registered player: it swaps Pro into USDT through the USDT/Pro pair and forwards that USDT straight to an attacker-controlled winner address. By looping a dust Pro transfer out of an attacker player clone, the helper repeatedly triggers the reward swap, each pass shipping USDT out of the pair to the attacker until the pair's USDT reserve is drained (~605K USDT per tx; ~$8.2M cumulative over ~13 txs). Any address can register as a player and drive the

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-ProToken_exp`: loss ~605K USDT (~$8.2M cumulative); date BNB Chain.
- Registry classes: `vuln/logic · vuln/access-control`.
