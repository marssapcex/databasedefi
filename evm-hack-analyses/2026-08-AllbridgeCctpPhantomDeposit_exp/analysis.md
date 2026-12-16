# 2026-08 — AllbridgeCctpPhantomDeposit: Allbridge CCTP — Phantom Deposit on Base (~$191K)

**Incident summary:** Allbridge’s new CCTP router on Base treated a Circle-attested generic MessageTransmitterV2.sendMessage as a real USDC deposit. The attacker authored a burn-shaped body declaring 1,000,000 USDC, pointed recipient at their own harness (so Circle’s TokenMessenger never minted), and set destinationCaller to Allbridge’s messenger. Circle attested it on Polygon on July 25; 24 days later, six seconds after a legitimate ~191k USDC inflow landed in the router, the attacker redeemed the phantom credit, flash-loaned the shortfall from Aave, called Router.receiveToken, and walked with ~189.75k USDC. Root cause is a single missing check in CCTPTokenMessenger.receiveCctpMessage: 1. Jul 25 (Polygon): MessageTransmitterV2.sendMessage with burn-shaped body, amount=1e12, recipient=harness, destinationCaller=Allbridge messenger, messageSender=remoteTokenMessengers[5]. No burn. Circle attests. 2. Aug 19 01:47:11 UTC (Base 50157342): Legitimate CCTP mint credits the router with ~191,112 USDC (total ~191,156). 3. 01:47:17 (50157345): Attacker calls harness with initcode that: - constructor → receiveCctpMe

**Loss: ~$191,156 USDC (router emptied). Attacker net ~189,751.55 USDC after 10 bp fee + Aave premium.** Bug class: **vuln/bridge/message-validation · vuln/bridge/false-deposit · vuln/defi/flash-loan**.

| Field | Value |
|---|---|
| Date | 2026-08-19 |
| Chain / block | Base (chainId 8453) |
| Vulnerable contract | Allbridge Next — CCTP router path (no liquidity pool) |
| Victim / pool | 0xaA119F7442eCC28b9a8F236707ADA8362CFF24fF |
| Attacker | 0x2419432344b0B892E592b2601B98eaE702Ba360e |
| Attack tx | 0x9f906fcd…e6a8 @ block 50157345 |
| Loss | ~$191,156 USDC (router emptied). Attacker net ~189,751.55 USDC after 10 bp fee + Aave premium |
| Bug class | vuln/bridge/message-validation · vuln/bridge/false-deposit · vuln/defi/flash-loan |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-AllbridgeCctpPhantomDeposit_exp/2026-08-AllbridgeCctpPhantomDeposit_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-AllbridgeCctpPhantomDeposit_exp" (rewrite)

Allbridge’s new CCTP router on Base treated a Circle-attested generic MessageTransmitterV2.sendMessage as a real USDC deposit. The attacker authored a burn-shaped body declaring 1,000,000 USDC, pointed recipient at their own harness (so Circle’s TokenMessenger never minted), and set destinationCaller to Allbridge’s messenger. Circle attested it on Polygon on July 25; 24 days later, six seconds after a legitimate ~191k USDC inflow landed in the router, the attacker redeemed the phantom credit, flash-loaned the shortfall from Aave, called Router.receiveToken, and walked with ~189.75k USDC. Root cause is a single missing check in CCTPTokenMessenger.receiveCctpMessage: 1. Jul 25 (Polygon): MessageTransmitterV2.sendMessage with burn-shaped body, amount=1e12, recipient=harness, destinationCaller=Allbridge messenger, messageSender=remoteTokenMessengers[5]. No burn. Circle attests. 2. Aug 19 01:47:11 UTC (Base 50157342): Legitimate CCTP mint credits the router with ~191,112 USDC (total ~191,156). 3. 01:47:17 (50157345): Attacker calls harness with initcode that: - constructor → receiveCctpMe

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-AllbridgeCctpPhantomDeposit_exp`: loss ~$191,156 USDC (router emptied). Attacker net ~189,751.55 USDC after 10 bp fee + Aave premium; date 2026-08-19.
- Registry classes: `vuln/bridge/message-validation · vuln/bridge/false-deposit · vuln/defi/flash-loan`.
