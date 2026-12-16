# 2026-09 — DoinGud: DoinGud acceptOffer pays the escrow twice — amount == 0 skips offer deletion

**Incident summary:** DoinGud's Polygon marketplace is an EIP-2535 diamond. The escrow USDC sits on the diamond 0xE3A161…eD6A. The bidding logic lives in an unverified facet 0x123aAFC8…, which the diamond delegatecalls. At the fork block that escrow already held 35,486.935717 USDC of other users' funds output.txt:616 — exactly one offer-sized balance, before the attacker deposits anything. acceptOffer (selector 0x5c924960) transfers price USDC to the caller. With amount == 0 it still pays, emits TransferSingle of value 0, and leaves the offer record in place. A second call with byte-identical calldata pays price again. amount > 0 reverts for this self-offer (the path that would move an NFT and retire the offer cannot complete), so zero is precisely the branch that skips cleanup. There is also no offerer != msg.sender check: the attacker is both maker and taker. The attacker flash-swaps 35,486.935717 USDC from the USDC/miMATIC pair 0x160532…4daD, makeOffers it into the escrow (selector 0xf6dbe82d), accepts twice, and repays 35,593.716868 USDC (borrow + 0.3% Uniswap V2 fee, round up). Net profit 35,380.1545

**Loss: 35,380.154566 USDC net output.txt:591. Two payouts of 35,486.935717 minus the 35,593.716868 flash-swap repayment.** Bug class: **vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/logic/wrong-condition**.

| Field | Value |
|---|---|
| Date | Polygon / attack block 94,170,781 (fork parent 94,170,780 output.txt:596) / 2026-09-21 03:27:25 UTC |
| Chain / block | Polygon / attack block 94,170,781 (fork parent 94,170,780 output.txt:596) / 2026-09-21 03:27:25 UTC |
| Vulnerable contract | Marketplace facet (delegatecalled) — 0x123aAFC8D0a07CE1A146E53aA899e77f21A2DDe1 via diamond 0xE3A161EdD679fC5ce2dB2316a4B6f7ab33a8eD6A |
| Attacker | 0xb8C717239BCACE558c3a8Dc471c16E07bF57a1Eb |
| Attacker contract | 0xe588834AA3161a0720E8F6bf223748D6098a4B76 (pre-deployed; the tx to is this contract, not a creation) |
| Attack tx | 0x56818a63077f5ba8bfc0bc0877ac33502a5d65cc79dbf5dfaac2a0b8545216a8 |
| Loss | 35,380.154566 USDC net output.txt:591. Two payouts of 35,486.935717 minus the 35,593.716868 flash-swap repayment |
| Bug class | vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/logic/wrong-condition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-DoinGud_exp/DoinGud_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-DoinGud_exp" (rewrite)

DoinGud's Polygon marketplace is an EIP-2535 diamond. The escrow USDC sits on the diamond 0xE3A161…eD6A. The bidding logic lives in an unverified facet 0x123aAFC8…, which the diamond delegatecalls. At the fork block that escrow already held 35,486.935717 USDC of other users' funds output.txt:616 — exactly one offer-sized balance, before the attacker deposits anything. acceptOffer (selector 0x5c924960) transfers price USDC to the caller. With amount == 0 it still pays, emits TransferSingle of value 0, and leaves the offer record in place. A second call with byte-identical calldata pays price again. amount > 0 reverts for this self-offer (the path that would move an NFT and retire the offer cannot complete), so zero is precisely the branch that skips cleanup. There is also no offerer != msg.sender check: the attacker is both maker and taker. The attacker flash-swaps 35,486.935717 USDC from the USDC/miMATIC pair 0x160532…4daD, makeOffers it into the escrow (selector 0xf6dbe82d), accepts twice, and repays 35,593.716868 USDC (borrow + 0.3% Uniswap V2 fee, round up). Net profit 35,380.1545

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-DoinGud_exp`: loss 35,380.154566 USDC net output.txt:591. Two payouts of 35,486.935717 minus the 35,593.716868 flash-swap repayment; date Polygon / attack block 94,170,781 (fork parent 94,170,780 output.txt:596) / 2026-09-21 03:27:25 UTC.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/logic/wrong-condition`.
