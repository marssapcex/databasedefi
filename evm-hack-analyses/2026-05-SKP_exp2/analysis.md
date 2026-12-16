# 2026-05 — SKP_exp2: SKP/USDT Exit-Scam Drain — Pre-Positioned 96.8%-of-Supply "Whitelist" Treasury + Pool Drain

**Incident summary:** This is not a conventional external hack — it is an exit scam with a vulnerability-shaped cover story, and the on-chain record proves it. Three facts establish that the operator armed every precondition: 1. WL_ADDRESS held 96.79% of the entire SKP supply at the fork block — balanceOf(WL) = 9,678,739,565.25 SKP out of totalSupply = 10,000,000,000 SKP. This was *not* created during the exploit transaction; on-chain queries show WL already held ~9.69B SKP 22 days before the drain. The "treasury redistribution during _transfer" narrative in some reports is mostly the router's fee-on-transfer balance snapshot — the supply was pre-concentrated long before. 2. WL_ADDRESS was set via onlyOwner setFeeWhiteList() ~6 days before the drain. No external party could nominate it. SKP's _transfer(from = PAIR, to = X) reverts with *"cannot buy or remove lp"* for any X that is not the whitelisted address — so only the operator's own contract could ever receive SKP out of the pair. 3. The SKP source was deliberately left unverified on BSCScan to conceal the transfer hook from LP buyers, and exit infras

**Loss: ~$212,195 USDT on-chain / +233,967.42 USDT net in this PoC (no flash-loan fees) — the SKP/USDT pool's real USDT liquidity.** Bug class: **Insider rug pull disguised as a "smart-contract vulnerability": owner-controlled fee-whitelist concentrating supply + permissioned pair outflow + broken AMM invariant on dump**.

| Field | Value |
|---|---|
| Date | BSC / 100,582,079 (PoC forks at 100,582,078) / May 2026 |
| Chain / block | BSC / 100,582,079 (PoC forks at 100,582,078) / May 2026 |
| Vulnerable contract | SKP token — 0xeCBDc0B76142740Bb564B8aA1BCd061Cb151a666 (source unverified) |
| Victim / pool | SKP/USDT PancakeSwap V2 pair — 0x47C8c3b123De467892aC7dF6Dfcf7CA3dB901733 |
| Attacker | 0x83B9e7EDC5B3127E4853A4F4945b92aa88eEF0C8 |
| Attack tx | 0xbc01ea37bd2ff8f6aa6afcfbe0406114ff27a01e9aa56102bfa4ad8a0c2f25ee |
| Loss | ~$212,195 USDT on-chain / +233,967.42 USDT net in this PoC (no flash-loan fees) — the SKP/USDT pool's real USDT liquidity |
| Bug class | Insider rug pull disguised as a "smart-contract vulnerability": owner-controlled fee-whitelist concentrating supply + permissioned pair outflow + broken AMM invariant on dump |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-SKP_exp2/SKP_exp2.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-SKP_exp2" (rewrite)

This is not a conventional external hack — it is an exit scam with a vulnerability-shaped cover story, and the on-chain record proves it. Three facts establish that the operator armed every precondition: 1. WL_ADDRESS held 96.79% of the entire SKP supply at the fork block — balanceOf(WL) = 9,678,739,565.25 SKP out of totalSupply = 10,000,000,000 SKP. This was *not* created during the exploit transaction; on-chain queries show WL already held ~9.69B SKP 22 days before the drain. The "treasury redistribution during _transfer" narrative in some reports is mostly the router's fee-on-transfer balance snapshot — the supply was pre-concentrated long before. 2. WL_ADDRESS was set via onlyOwner setFeeWhiteList() ~6 days before the drain. No external party could nominate it. SKP's _transfer(from = PAIR, to = X) reverts with *"cannot buy or remove lp"* for any X that is not the whitelisted address — so only the operator's own contract could ever receive SKP out of the pair. 3. The SKP source was deliberately left unverified on BSCScan to conceal the transfer hook from LP buyers, and exit infras

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-SKP_exp2`: loss ~$212,195 USDT on-chain / +233,967.42 USDT net in this PoC (no flash-loan fees) — the SKP/USDT pool's real USDT liquidity; date BSC / 100,582,079 (PoC forks at 100,582,078) / May 2026.
- Registry classes: `Insider rug pull disguised as a "smart-contract vulnerability": owner-controlled fee-whitelist concentrating supply + permissioned pair outflow + broken AMM invariant on dump`.
