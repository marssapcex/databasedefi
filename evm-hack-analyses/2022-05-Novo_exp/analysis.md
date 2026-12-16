# 2022-05 — NOVO: the allowance check in `transferFrom` is commented out, so anyone can drain the PancakeSwap pair's NOVO supply and sell it at the distorted price

**Incident summary:** **NOVO** is a DeFi token on **BSC** (`0x6Fb2020C236BBD5a7DDEb07E14c9298642253333`, a `TransparentUpgradeableProxy` whose logic implementation is `0xa0787DaAD6062349f63b7c228CBFd5d8A3dB08F1`, Solidity v0.8.7, optimizer 200 runs). In the token's **`transferFrom`**, the **allowance check and allowance decay were commented out** — leaving a check-less ERC-20 "pull" that can move **any holder's balance, including the NOVO/WBNB PancakeSwap pair's** — and there is **no allowance verification** anywhere. On **29 May 2022** an attacker (`0x31a7cc04987520cefacd46f734943a105b29186e`, contract `0x3463a663de4ccc59c8b21190f81027096f18cf2a`) exploited it:
1. **flash-swapped 17.2 WBNB** for NOVO;
2. through the vulnerable **`transferFrom`**, **pulled ~113,951,614 NOVO out of the PancakeSwap pair** (`0x128cd0Ae1a0aE7e67419111714155E1B1c6B2D8D`) without approval — **draining the pair's NOVO supply**;
3. with the pair's NOVO now nearly exhausted, the **NOVO price in the pair exploded**, and the attacker **sold 4,511,616 NOVO for 265 WBNB**;
4. repaid the 17.2 WBNB flash loan, **kept 248.12 WBNB**, and **repeated the exploit a second time for another ~30 BNB** — total **278 BNB (~$83K; registry: ~248.124 WBNB net in the single-tx PoC; CertiK ~$83K / "Reported loss $86K")**.

The attacker's proceeds were sent to a separate EOA (`0x0376…`) and then to **Tornado Cash**. Novodefi relaunched on 21 July 2022, but was exploited again on 11 October 2022 for ~$16K during a reward-program update. The registry PoC (`2022-05-Novo_exp`, BSC fork block **18,225,002**) starts with 10 WBNB, performs the pair drain via `transferFrom` and ends at **258.124139366198266632 WBNB** after repaying **17.6472 WBNB** of flash-swap debt (net **248.124 WBNB**). Attack tx `0xc346adf14e5082e6df5aeae650f3d7f606d7e08247c2b856510766b4dfcdc57f`.

| Field | Value |
|---|---|
| Date | 29 May 2022 (fork block **18,225,002**) |
| Chain / block | BSC |
| Vulnerable contract | `NOVO` token `0x6Fb2020C236BBD5a7DDEb07E14c9298642253333` (impl `0xa0787DaAD6062349f63b7c228CBFd5d8A3dB08F1`; Solidity v0.8.7, optimizer 200 runs) — `transferFrom` allowance check commented out |
| Victim pool | NOVO/WBNB PancakeSwap pair `0x128cd0Ae1a0aE7e67419111714155E1B1c6B2D8D` |
| Attacker | EOA `0x31a7cc04987520cefacd46f734943a105b29186e`; contract `0x3463a663de4ccc59c8b21190f81027096f18cf2a` |
| Attack tx | `0xc346adf14e5082e6df5aeae650f3d7f606d7e08247c2b856510766b4dfcdc57f` |
| Loss | **~278 BNB (~$83K)** across two runs (PoC: net **248.124 WBNB**; CertiK/reporters: ~$83K–$86K) |
| Bug class | Broken ERC20 `transferFrom` — the allowance check/decay is commented out, so anyone can spend any holder's balance (including the AMM pair's) without approval |

## Sources (analysis articles)

1. **CertiK** — *Novo Defi Incident Analysis*, 17 November 2022 — <https://www.certik.com/skynet-report/novo-defi-incident-analysis>
2. **Smart Contract Hacking** — *Novo Hack (2022) — $86K* — <https://smartcontractshacking.com/hacks/novo-hack-2022>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. CertiK — "Novo Defi Incident Analysis" (rewrite)

On **29 May 2022**, Novo Defi's token, Novo, was exploited via a flash-loan attack, causing a loss of **~278 BNB (around $83K)**. The attacker exploited a vulnerability in their contract's **`transferFrom()`** function, which allowed the attacker to manipulate the token price in the PancakeSwap pair. (Novo Defi relaunched on 21 July 2022 and had another setback on 11 October after being exploited for **~$16k** while making an update to their reward program.)

1. The attacker started out with a **flash loan for 17.2 WBNB** which was swapped for NOVO.
2. The attacker then **drained the NOVO supply in the PancakeSwap pool**, through a vulnerable `transferFrom()` function, transferring out **113,951,614 NOVO**.
3. As the NOVO supply had been significantly reduced in step 2, the attacker was able to **swap 4,511,616 tokens for 265 WBNB**.
4. The flash loan was completed by repaying the 17.2 WBNB loan, leaving the attacker with **248 WBNB**.
5. The attacker conducted the exploit a **second time** and gained another **30 BNB** after borrowing and repaying 17.2 WBNB.

In the Novo contract a **vital check had been left commented out** — the code would have checked that the amount a sender wanted to send did not exceed the allowance, which would have prevented the exploit. The attacker took **278 BNB**, sent to a separate EOA `0x0376…` during the flash-loan transactions, then all to **Tornado Cash**.

---

## 2. Smart Contract Hacking — "Novo Hack (2022)" (rewrite)

**Reported loss $86K — May 29, 2022.** On May 29, 2022, an attacker exploited Novo DeFi's NOVO token on BNB Smart Chain using flash-loaned WBNB. A **missing allowance check in `transferFrom`** let the attacker disrupt the NOVO supply in the PancakeSwap pair, then sell NOVO at the distorted pool price. CertiK calculated the loss at about **278 BNB, or roughly $83,000** at the time.

1. The attacker flash-borrowed **17.2 WBNB** and swapped it for NOVO.
2. A vulnerable `transferFrom` path let the attacker **pull about 113.95 million NOVO from the PancakeSwap pair** without the intended allowance restriction.
3. The reduced NOVO supply changed the pool economics, allowing the attacker to **sell NOVO for 265 WBNB**.
4. After repaying the flash loan, the first run produced about **248 WBNB**; a second run added about **30 BNB**.
5. The analysis traces the resulting 278 BNB to another EOA and then to **Tornado Cash**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-05-Novo_exp` reproduces the drain at **BSC block 18,225,002**:

- The PoC starts with **10 WBNB**, flash-swaps **17.6472 WBNB**, calls the `NOVO` token's `transferFrom(pair, attacker, amount)` (its allowance check is **commented out** in the logic implementation `0xa0787DaA…08F1`) to pull the NOVO out of the **NOVO/WBNB pair** `0x128cd0Ae…2D8D`, sells it back into the now-thin pair, repays the flash-swap debt, and ends at **258.124139366198266632 WBNB** — a **248.124 WBNB** net profit (`output.txt:6`, `output.txt:389`).
- Live: 113,951,614 NOVO pulled from the pair; 265 WBNB for 4,511,616 NOVO; 248 WBNB first run + 30 BNB second run; attacker `0x31a7cc04987520cefacd46f734943a105b29186e`, contract `0x3463a663de4ccc59c8b21190f81027096f18cf2a`, tx `0xc346adf1…dc57f`; funds to Tornado Cash.
- Registry notes: NOVO logic Solidity v0.8.7, optimizer 200 runs; pair v0.5.16 (optimizer off); proxy v0.6.12 (optimizer on).
