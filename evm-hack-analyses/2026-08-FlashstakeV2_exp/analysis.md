# 2026-08 — FlashstakeV2: Flashstake V2 — Unit-based instant rewards dump into a mispriced FLASH/WETH pool

**Incident summary:** 1. Flashstake V2 pays yield up front. A user locks FLASH for a chosen number of seconds. getMintAmount() sizes the minted FLASH as amountIn * expiry * FPY / (1e18 * 365 days) — a function of token *units*, lock duration, and the fraction of supply already locked. It never reads an oracle or a market price. 2. FlashApp turns those units into WETH in the same call. If the stake receiver is FlashApp, receiveFlash() forwards the freshly minted FLASH into the FLASH/WETH pool and stakeWithFeeRewardDistribution() pays the staker WETH from pool reserves. 3. Cheap FLASH on thin venues is the input. The attacker spent 0.116790155846061524 WETH to buy 296,288.326868092461648081 legacy FLASH via DODO, Uniswap V2 FLASH/WETH, and AMP → FlashApp.swap. 4. A 653-day lock minted ~145k FLASH and sold it for 0.545 WETH. After repaying the flash loan the attacker kept 0.428499986522887148 WETH. No oracle was manipulated — the mispriced reward pool itself was the extraction sink. The protocol prices time-locked FLASH units as if they were a claim on WETH in a live AMM. Those are different assets: - Mint f

**Loss: 0.545290142368948672 WETH drained from the FLASH/WETH reward pool (~$886); attacker net 0.428499986522887148 WETH (~$696).** Bug class: **vuln/logic/reward-calculation · vuln/oracle/missing-validation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / PoC fork block 25,798,653 / 2026-08-20 |
| Chain / block | Ethereum (chainId 1) / PoC fork block 25,798,653 / 2026-08-20 |
| Vulnerable contract | FlashProtocol 0x15EB0c763581329C921C8398556EcFf85Cc48275 |
| Victim / pool | FLASH/WETH reward pool 0xC9fc5a6007c9801ebae1813D4D03208C4E85be44 |
| Attacker | 0xa521f8c249eb055796B765642Eed78c01CD620D1 |
| Attacker contract | 0xfA9D717678DdAf60A123c6Ba0506521e923793d0 (unverified) |
| Attack tx | 0xe3a7bd727174526096ebb51672cd3f801fc03ff984d351673373df6b0c166393 — block 25,798,654 |
| Loss | 0.545290142368948672 WETH drained from the FLASH/WETH reward pool (~$886); attacker net 0.428499986522887148 WETH (~$696) |
| Bug class | vuln/logic/reward-calculation · vuln/oracle/missing-validation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-FlashstakeV2_exp/2026-08-FlashstakeV2_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-FlashstakeV2_exp" (rewrite)

1. Flashstake V2 pays yield up front. A user locks FLASH for a chosen number of seconds. getMintAmount() sizes the minted FLASH as amountIn * expiry * FPY / (1e18 * 365 days) — a function of token *units*, lock duration, and the fraction of supply already locked. It never reads an oracle or a market price. 2. FlashApp turns those units into WETH in the same call. If the stake receiver is FlashApp, receiveFlash() forwards the freshly minted FLASH into the FLASH/WETH pool and stakeWithFeeRewardDistribution() pays the staker WETH from pool reserves. 3. Cheap FLASH on thin venues is the input. The attacker spent 0.116790155846061524 WETH to buy 296,288.326868092461648081 legacy FLASH via DODO, Uniswap V2 FLASH/WETH, and AMP → FlashApp.swap. 4. A 653-day lock minted ~145k FLASH and sold it for 0.545 WETH. After repaying the flash loan the attacker kept 0.428499986522887148 WETH. No oracle was manipulated — the mispriced reward pool itself was the extraction sink. The protocol prices time-locked FLASH units as if they were a claim on WETH in a live AMM. Those are different assets: - Mint f

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-FlashstakeV2_exp`: loss 0.545290142368948672 WETH drained from the FLASH/WETH reward pool (~$886); attacker net 0.428499986522887148 WETH (~$696); date Ethereum (chainId 1) / PoC fork block 25,798,653 / 2026-08-20.
- Registry classes: `vuln/logic/reward-calculation · vuln/oracle/missing-validation · vuln/logic/missing-check`.
