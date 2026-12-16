# 2023-05 — Bitpaidio (BTP) Staking: the reinvest branch reuses the cached `end_time` without re-checking it is in the future — a zero-amount `Lock_Token(1, 0)` writes `reinvest = 1` and a stale lock, so after 180 days any flash-loaned deposit into that slot is instantly withdrawable with 5% ROI: +10,417.70 BTP (~$30K total)

**Incident summary:** **Bitpaidio `Staking`** (`0x9D6d817ea5d4A69fF4C4509bea8F9b2534Cec108`, Solidity v0.8.14, optimizer 200 runs) offers fixed-term staking with flat ROI (180/270/365-day plans paying 5%/10%/20%) on **BTP** (`CommonBEP20` `0x40F75eD09c7Bc89Bf596cE0fF6FB2ff8D02aC019`, v0.8.3). To support topping up a stake, `Lock_Token` branches on a per-user `reinvest` flag: first deposit (`reinvest == 0`) sets `start_time = now`, `end_time = now + 180 days`, `reinvest = 1`; **reinvest** (`reinvest == 1`) keeps the existing `start_time`/`end_time` and only bumps `amount`. The fatal mistake: the reinvest branch **never re-checks whether the inherited `end_time` is still in the future**. If a matured position (`end_time` past) has been emptied (`amount == 0`), `reinvest` is still `1` and the dead `end_time` is still stored — a new deposit into that slot inherits the expired lock and is **immediately withdrawable**.

Attack (BSC, block **28,176,675**, May 2023, tx `0x1ae499ccf292a2ee5e550702b81a4a7f65cd03af2c604e2d401d52786f459ba6`; attacker EOA `0x878a36edfb757e8640ff78b612f839b63adc2e51`, contract `0x7b9265c6aa4b026b7220eee2e8697bf5ffa6bb9a`; BTP/USDT pair `0x858DE6F832c9b92E2EA5C18582551ccd6add0295` flash loan):
1. **primes the slot** (months in advance or once): `Lock_Token(1, 0)` with zero tokens writes `reinvest = 1` and `end_time = now + 180 days` — a do-nothing deposit that only ages;
2. waits until that `end_time` has passed (≥180 days);
3. **flash-loans ~219,349 BTP** from the BTP/USDT pair;
4. `Lock_Token(1, 219,349 BTP)` — the reinvest branch reuses the long-dead `end_time`, so the position is mature the instant it is funded;
5. `withdraw(1)` — `require(now >= end_time)` passes and pays **principal + 5% ROI = 230,316.45 BTP**;
6. repays the flash loan (219,898.75 BTP incl. 0.25% fee) and keeps **+10,417.70 BTP**; the live drain emptied the staking contract (**~$30K**).

**Loss: ~$30K (PoC nets 10,417.70 BTP per round).** Bug class: **broken time-lock invariant — stale (cached) lock-expiry reused across deposits ⇒ instant withdrawal**.

| Field | Value |
|---|---|
| Date | May 2023 (fork block **28,176,675**) |
| Chain / block | BSC |
| Vulnerable contract | `Staking` `0x9D6d817ea5d4A69fF4C4509bea8F9b2534Cec108` (v0.8.14, opt 200) |
| Token | BTP `CommonBEP20` `0x40F75eD09c7Bc89Bf596cE0fF6FB2ff8D02aC019` (v0.8.3) |
| Flash source | BTP/USDT pair `0x858DE6F832c9b92E2EA5C18582551ccd6add0295` |
| Attacker | EOA `0x878a36ed…2e51` / contract `0x7b9265c6…bb9a` |
| Attack tx | `0x1ae499ccf292a2ee5e550702b81a4a7f65cd03af2c604e2d401d52786f459ba6` |
| Loss | **+10,417.70 BTP (~$30K)** |
| Bug class | Stale `end_time` reused in reinvest branch |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bitpaidio_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bitpaidio_exp" (rewrite)

`Lock_Token` with `reinvest == 1` keeps the stored `end_time` unchecked. Seed with `Lock_Token(1, 0)`, let 180 days pass, flash 219,349 BTP, `Lock_Token(1, 219_349)` → `withdraw(1)` pays 230,316.45 BTP → repay → **+10,417.70 BTP**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-Bitpaidio_exp` forks BSC at block **28,176,675**:

- PoC: zero-deposit prime → wait → flash 219,349 BTP → reinvest lock → withdraw 230,316.45 BTP → **+10,417.70 BTP** (tx `0x1ae499cc…9ba6`).
- Registry notes: Staking v0.8.14 opt 200; classes `vuln/logic/state-update · vuln/logic/incorrect-state-transition · vuln/logic/wrong-condition`.
