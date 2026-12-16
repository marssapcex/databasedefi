# 2026-04 — MONA_LisaVault: MONA / LisaVault Exploit — Self-Referral Node Farming + Insider LP Drain

**Incident summary:** LisaVault sells "nodes." Each node: 1. costs 220 USDT, split by the vault into 80 → vault reserve, 20 → swapped to WBNB, 70 → Level-1 referrer, 50 → Level-2 referrer; 2. grants the buyer a fixed 400 MONA dividend, claimable via claim(); 3. is gated by a "one node per address" rule (isNode[msg.sender]) and a referral-chain lookup (getUpwardReferrers). Two design flaws turn this into a self-funding farm: - The per-address cap is per-msg.sender, so an attacker deploys *N* throw-away NodeBuyer contracts; each is a fresh address that passes the isNode check. The PoC deploys 25 of them. - The referral graph is permissionlessly attacker-bindable. bindReferrer() → referralRegistry.bind() lets each sybil bind the attacker as its Level-1 referrer, and the attacker pre-binds its *own* Level-2 address. The vault then pays 70 + 50 = 120 USDT of every 220 USDT node straight back into attacker-controlled tiers, and hands out 400 MONA per node from a shared dividend pool that nobody guards. On top of that, the deployer wallet was also the sole MONA/USDT LP provider (insider component). Redeeming the

**Loss: 20,357.8 USDT net to the attack contract + 10,000 MONA dividends, sourced from (a) 25,831.3 USDT redeemed out of the MONA/USDT LP and (b) a 982,300 MONA vault dividend pool. PoC header quotes the full on-chain figure ≈ 6.** Bug class: **vuln/access-control/fake-account-substitution · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BSC / fork at 92,429,267 (attack at 92,429,268) / Apr 2026 |
| Chain / block | BSC / fork at 92,429,267 (attack at 92,429,268) / Apr 2026 |
| Vulnerable contract | LisaVault node-sale contract — 0xaEa6E5CA6c1FeeAbBd3A114BCbca30A21424F76b (UNVERIFIED). Verified sibling logic: NodeSubscriptionLisa 0xb9D8F0… |
| Victim / pool | MONA/USDT PancakeSwap pair 0x4Dfb65E12f331c58380C55d7f288FE8fB22D3EA7 |
| Attacker | 0x7eeEC499e501293f6e589d550046375a2ad0b4c3 |
| Attack tx | 0x3a60e1b3a4b0736be4f31839bfd7abc8bfc53b93ddbd3702e77fbc64561a7ea4 |
| Loss | 20,357.8 USDT net to the attack contract + 10,000 MONA dividends, sourced from (a) 25,831.3 USDT redeemed out of the MONA/USDT LP and (b) a 982,300 MONA vault dividend pool. PoC header quotes the full on-chain figure ≈ 60,950 USDT (attacker controlled a larger separate LP stake than this fork block exposes). |
| Bug class | vuln/access-control/fake-account-substitution · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-MONA_LisaVault_exp/MONA_LisaVault_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-MONA_LisaVault_exp" (rewrite)

LisaVault sells "nodes." Each node: 1. costs 220 USDT, split by the vault into 80 → vault reserve, 20 → swapped to WBNB, 70 → Level-1 referrer, 50 → Level-2 referrer; 2. grants the buyer a fixed 400 MONA dividend, claimable via claim(); 3. is gated by a "one node per address" rule (isNode[msg.sender]) and a referral-chain lookup (getUpwardReferrers). Two design flaws turn this into a self-funding farm: - The per-address cap is per-msg.sender, so an attacker deploys *N* throw-away NodeBuyer contracts; each is a fresh address that passes the isNode check. The PoC deploys 25 of them. - The referral graph is permissionlessly attacker-bindable. bindReferrer() → referralRegistry.bind() lets each sybil bind the attacker as its Level-1 referrer, and the attacker pre-binds its *own* Level-2 address. The vault then pays 70 + 50 = 120 USDT of every 220 USDT node straight back into attacker-controlled tiers, and hands out 400 MONA per node from a shared dividend pool that nobody guards. On top of that, the deployer wallet was also the sole MONA/USDT LP provider (insider component). Redeeming the

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-MONA_LisaVault_exp`: loss 20,357.8 USDT net to the attack contract + 10,000 MONA dividends, sourced from (a) 25,831.3 USDT redeemed out of the MONA/USDT LP and (b) a 982,300 MONA vault dividend pool. PoC header quotes the full on-chain figure ≈ 60,950 USDT (attacker controlled a larger separate LP stake than this fork block exposes).; date BSC / fork at 92,429,267 (attack at 92,429,268) / Apr 2026.
- Registry classes: `vuln/access-control/fake-account-substitution · vuln/logic/missing-check`.
