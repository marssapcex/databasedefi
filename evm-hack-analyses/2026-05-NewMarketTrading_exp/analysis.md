# 2026-05 — NewMarketTrading: New Market Trading Exploit — Payload-Forgery Drain via Axelar "Express" Path on a Gnosis Safe Module

**Incident summary:** SquidRouterModule is a Gnosis Safe module that lets a Squid/Axelar cross-chain message drive swap/approve actions on a Safe that has installed the module. It inherits Axelar's AxelarExpressExecutableWithToken, which exposes a permissionless "express" fast path, expressExecuteWithToken(...) (AxelarExpressExecutableWithToken.sol:111-148). The express path is meant for off-chain relayers to *front* the bridged tokens and be reimbursed later once the real cross-chain message clears the Axelar gateway — so it deliberately performs no gateway / cryptographic validation of the message. The module's override of _executeWithToken (SquidRouterModule.sol:142-157) "authenticates" the source only by parsing a caller-supplied sourceAddress string and comparing it to the public squidRouter address. It then decodes the safe and delegate straight out of the caller-supplied payload and executes the requested actions — checking only that delegate holds a permission on safe, never that msg.sender == delegate (SquidRouterModule.sol:159-193, BaseModule.sol:133-149). So anyone can call expressExecuteWithTo

**Loss: ~$3.98M total across 88 Gnosis Safes on Ethereum / Base / Arbitrum. This PoC drains one Ethereum victim Safe: 5,805.95 USDC (≈$5,806)..** Bug class: **vuln/access-control/missing-auth · vuln/bridge/message-spoofing · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum / 25,170,513 / May 25, 2026 |
| Chain / block | Ethereum / 25,170,513 / May 25, 2026 |
| Vulnerable contract | SquidRouterModule (NMT Safe module) — 0x1f1d37a3Bf840e35c6a860c7C2dA71Fe555123ca (verified) |
| Victim / pool | Gnosis Safe 0xa081B9F72d586624F2eaA1eaCf53C1A268810e4E (this PoC's target; 88 Safes affected in total) |
| Attacker | 0x7c82cB4b2909C50C7c0F2B696Eee7565e0a23BB8 (main operator), 0x9BDC730183821b6bb2B51BE30B77C964FA645b91 (co-operator, sent this tx) |
| Attacker contract | 0xe1d5FCfBba4d46F4937de369De415dD7E2D3265a (Ethereum wrapper) |
| Attack tx | 0x59d17fd31e31959b2d562508bf91c4fc1271682ba7d61a6209865e1151b69aea |
| Loss | ~$3.98M total across 88 Gnosis Safes on Ethereum / Base / Arbitrum. This PoC drains one Ethereum victim Safe: 5,805.95 USDC (≈$5,806). |
| Bug class | vuln/access-control/missing-auth · vuln/bridge/message-spoofing · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-NewMarketTrading_exp/NewMarketTrading_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-NewMarketTrading_exp" (rewrite)

SquidRouterModule is a Gnosis Safe module that lets a Squid/Axelar cross-chain message drive swap/approve actions on a Safe that has installed the module. It inherits Axelar's AxelarExpressExecutableWithToken, which exposes a permissionless "express" fast path, expressExecuteWithToken(...) (AxelarExpressExecutableWithToken.sol:111-148). The express path is meant for off-chain relayers to *front* the bridged tokens and be reimbursed later once the real cross-chain message clears the Axelar gateway — so it deliberately performs no gateway / cryptographic validation of the message. The module's override of _executeWithToken (SquidRouterModule.sol:142-157) "authenticates" the source only by parsing a caller-supplied sourceAddress string and comparing it to the public squidRouter address. It then decodes the safe and delegate straight out of the caller-supplied payload and executes the requested actions — checking only that delegate holds a permission on safe, never that msg.sender == delegate (SquidRouterModule.sol:159-193, BaseModule.sol:133-149). So anyone can call expressExecuteWithTo

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-NewMarketTrading_exp`: loss ~$3.98M total across 88 Gnosis Safes on Ethereum / Base / Arbitrum. This PoC drains one Ethereum victim Safe: 5,805.95 USDC (≈$5,806).; date Ethereum / 25,170,513 / May 25, 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/bridge/message-spoofing · vuln/logic/missing-check`.
