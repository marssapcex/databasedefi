# 2026-10 — MakerDAOFlipKeeper: MakerDAO flip-keeper — ungated 0x8804d1de hopes a caller-supplied worker, then exits 200 WETH

**Incident summary:** This is not a MakerDAO Vat, Flipper, or GemJoin bug. Those contracts did what they are supposed to do. The loss is a dormant third-party liquidation keeper. The keeper is an OpenZeppelin AdminUpgradeabilityProxy whose implementation at 0x6839…5546 is unverified. Its drain selector 0x8804d1de(address,uint256) never reads authority or msg.sender. A public alert described this as "ds-auth with authority == 0". That framing is wrong: other selectors on the same bytecode do check the caller. This one does not check at all. See the header of test/MakerDAOFlipKeeper_exp.sol. Called by a fresh EOA, the drain hopes the attacker's worker (vat.can goes from 0 to 1) and hands it control. The worker calls Flipper.deal on auctions 1457, 1458, 1459, and 1460. Each credits the keeper 50 WETH of ETH-A gem. Vat.flux moves 200 WETH of gem to the worker, GemJoin.exit pays out 200 WETH, and the worker unwraps and forwards 200 ETH. [PASS] testExploit() gas 765,949 output.txt:4. The proxy source is verified. The implementation is not, so the drain body below is RECONSTRUCTED from the live trace and the dec

**Loss: 200 ETH exactly (200 WETH unwrapped). output.txt:196. Alert figure ~$538K. Not a Maker core loss.** Bug class: **vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/incorrect-state-transition**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chain id 1) / exploit block 26,131,471, fork parent 26,131,470 / 6 October 2026, 06:13:11 UTC |
| Chain / block | Ethereum mainnet (chain id 1) / exploit block 26,131,471, fork parent 26,131,470 / 6 October 2026, 06:13:11 UTC |
| Vulnerable contract | Third-party ETH-A flip keeper, EIP-1967 AdminUpgradeabilityProxy 0x9c05a05893Ada984FC20D0DA0c046De5Cc0e8273. Implementation 0x68399ed8aa33C5b43F863EE6782de492006A5546 (unverified) |
| Attacker | 0x01EB957E5C7DcDDD60F3C875956cCc6fb9BdA5FA (fresh nonce-2 EOA). The PoC pranks makeAddr("attacker") = 0x9dF0C6b0066D5317aA5b38B36850548DaCCa6B4e instead |
| Attacker contract | Real helper 0xEc997d2aD033277913d6002277353368E8321dcF, which created worker 0xF09A13072ed939B79bC25b66AA3a836eA6DcC170. PoC worker is FlipKeeperWorker at 0xA9d5026A3fF2db063632bE894537ce4Fb11688bC output.txt:21 |
| Attack tx | 0xbb6940f7c2a1e68cafbae7bb9b94d09af9af06ec3a114f6996f2cab993f3a88c |
| Loss | 200 ETH exactly (200 WETH unwrapped). output.txt:196. Alert figure ~$538K. Not a Maker core loss |
| Bug class | vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/incorrect-state-transition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-MakerDAOFlipKeeper_exp/MakerDAOFlipKeeper_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-MakerDAOFlipKeeper_exp" (rewrite)

This is not a MakerDAO Vat, Flipper, or GemJoin bug. Those contracts did what they are supposed to do. The loss is a dormant third-party liquidation keeper. The keeper is an OpenZeppelin AdminUpgradeabilityProxy whose implementation at 0x6839…5546 is unverified. Its drain selector 0x8804d1de(address,uint256) never reads authority or msg.sender. A public alert described this as "ds-auth with authority == 0". That framing is wrong: other selectors on the same bytecode do check the caller. This one does not check at all. See the header of test/MakerDAOFlipKeeper_exp.sol. Called by a fresh EOA, the drain hopes the attacker's worker (vat.can goes from 0 to 1) and hands it control. The worker calls Flipper.deal on auctions 1457, 1458, 1459, and 1460. Each credits the keeper 50 WETH of ETH-A gem. Vat.flux moves 200 WETH of gem to the worker, GemJoin.exit pays out 200 WETH, and the worker unwraps and forwards 200 ETH. [PASS] testExploit() gas 765,949 output.txt:4. The proxy source is verified. The implementation is not, so the drain body below is RECONSTRUCTED from the live trace and the dec

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-MakerDAOFlipKeeper_exp`: loss 200 ETH exactly (200 WETH unwrapped). output.txt:196. Alert figure ~$538K. Not a Maker core loss; date Ethereum mainnet (chain id 1) / exploit block 26,131,471, fork parent 26,131,470 / 6 October 2026, 06:13:11 UTC.
- Registry classes: `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/incorrect-state-transition`.
