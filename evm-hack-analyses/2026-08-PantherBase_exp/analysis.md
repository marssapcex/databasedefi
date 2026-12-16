# 2026-08 — PantherBase: Panther Protocol (Base): unopposed self-answered governance proposal captures the Safe

**Incident summary:** The Zodiac Reality.eth governance module allows a fully permissionless path with no safeguard against an unopposed self-answered proposal: anyone can (1) submit a governance proposal, (2) bond a yes answer to their OWN proposal, and (3) execute it once finalized. No competing no bond is required inside the challenge window, so an unopposed self-answer finalizes after the 12h timeout and executes - capturing the fund-holding Safe's authority to move ~5.12M ZKP to the attacker. No code bug and no stolen key; the missing safeguard is that the Reality.eth module was not disabled while there was no active governance proposal. The Zodiac Reality.eth governance module allows a fully permissionless path with no safeguard against an unopposed self-answered proposal: anyone can (1) submit a governance proposal, (2) bond a yes answer to their OWN proposal, and (3) execute it once finalized. No competing no bond is required inside the challenge window, so an unopposed self-answer finalizes after the 12h timeout and executes - capturing the fund-holding Safe's authority to move ~5.12M ZKP to the

**Loss: ~5.12M ZKP moved (pre-launch, no user funds lost).** Bug class: **vuln/logic · vuln/access-control**.

| Field | Value |
|---|---|
| Date | Aug 2026 (Base) |
| Chain / block | Base |
| Vulnerable contract | 0xce01759b… (Finding #2026: RealityModule) |
| Loss | ~5.12M ZKP moved (pre-launch, no user funds lost) |
| Bug class | vuln/logic · vuln/access-control |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-PantherBase_exp/2026-08-PantherBase_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-PantherBase_exp" (rewrite)

The Zodiac Reality.eth governance module allows a fully permissionless path with no safeguard against an unopposed self-answered proposal: anyone can (1) submit a governance proposal, (2) bond a yes answer to their OWN proposal, and (3) execute it once finalized. No competing no bond is required inside the challenge window, so an unopposed self-answer finalizes after the 12h timeout and executes - capturing the fund-holding Safe's authority to move ~5.12M ZKP to the attacker. No code bug and no stolen key; the missing safeguard is that the Reality.eth module was not disabled while there was no active governance proposal. The Zodiac Reality.eth governance module allows a fully permissionless path with no safeguard against an unopposed self-answered proposal: anyone can (1) submit a governance proposal, (2) bond a yes answer to their OWN proposal, and (3) execute it once finalized. No competing no bond is required inside the challenge window, so an unopposed self-answer finalizes after the 12h timeout and executes - capturing the fund-holding Safe's authority to move ~5.12M ZKP to the

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-PantherBase_exp`: loss ~5.12M ZKP moved (pre-launch, no user funds lost); date Base.
- Registry classes: `vuln/logic · vuln/access-control`.
