# 2022-04 — Wiener DOGE (Wdoge): the token burns a fee on `skim()` transfers, so the LP's WDOGE balance collapses and `sync()` lets the attacker buy back the 2,978 WBNB reserve

**Incident summary:** **Wiener DOGE (WDOGE)** is (per the registry) the wrapped-Doge-style token on **BSC** — token `0x46bA8a59f4863Bd20a066Fd985B163235425B5F9` and its **WDOGE/WBNB PancakeSwap pair** `0xB3e708…`. Its token **takes a fee on every transfer, including transfers the pair itself makes** — so the pair is *not* excluded from fees. On **24–25 April 2022** (25 April 08:33 UTC) an attacker (`0x962f8b446de3e524cf99042149ebecc0130bcdbf`, tx `0x4f2005e3815c15d1a9abd8588dd1464769a00414a6b7adcbfd75a5331d378e1d`) ran the standard deflationary-pair exploit:
1. **Flash-loaned 2,900 BNB** (Beosin/CertiK) and swapped it for **6,638,066,501,837 WDOGE** (LP state: 199,177,850,468 WDOGE / 2,978 WBNB → the pair now holds 5,178,624,112,169 WDOGE / 2,978 WBNB after fees);
2. sent **5,974,259,851,654 WDOGE back to the LP** (some fees taken), drowning the pair in WDOGE;
3. called **`skim()`** to retrieve the surplus **4,979,446,261,701 WDOGE** — but because **the pair is not exempt from the deflationary fee, the `skim` transfer itself burned a large chunk of the pair's WDOGE**, emptying the pair's WDOGE side;
4. called **`sync()`**, which updates the pair's cached reserves to the now-tiny WDOGE balance + **2,978 WBNB** — making WDOGE astronomically expensive;
5. **swapped the remaining WDOGE for 2,978 WBNB**, repaid the flash loan and **netted 78 BNB profit** (~**$30K**). Because the swap wipes the WDOGE reserve, the WDOGE/WBNB pair is left with essentially no WDOGE and a drained WBNB side — the token **depegged**.

The root cause, in the registry's words: **"WDOGE's `transfer`/pair interaction left the WDOGE/WBNB pair's reserves inconsistent (`balanceOf` ≠ `reserve`), so `skim`/`sync`/`swap` could be chained to extract WBNB"** — a broken constant-product invariant caused by a fee-on-transfer token that doesn't exclude the pair. CertiK and Beosin both published analyses ("Although the amount involved is small, Beosin decided to share the analysis as the exploitation flow is a typical one"). Beosin's recommendation: "deflationary tokens should try to include a fee exclusion for transaction pairs when interacting with them." The loss was small (~**78.6 BNB / $30.2K**) but the pattern — **skim → fee burns pair balance → sync → swap** — is one of the canonical CPMM composability bugs. The registry PoC (`2022-04-Wdoge_exp`) forks BSC at block **17,248,705** and chains `skim`/`sync`/`swap` to extract **2,978,658,352,619,485,704,640 wei ≈ 2,978 WBNB-class dust** via the WDOGE pair.

| Field | Value |
|---|---|
| Date | 24–25 April 2022 (fork block **17,248,705**) |
| Chain / block | BSC |
| Vulnerable contract | WDOGE token `0x46bA8a59f4863Bd20a066Fd985B163235425B5F9` + its WDOGE/WBNB Pancake pair `0xB3e708…` |
| Attacker | `0x962f8b446de3e524cf99042149ebecc0130bcdbf` (Beosin); flash loan **2,900 BNB** |
| Attack tx | `0x4f2005e3815c15d1a9abd8588dd1464769a00414a6b7adcbfd75a5331d378e1d` |
| Loss | **~78.6 BNB (~$30.2K)** profit from the pair — 2,978 WBNB reserve swapped out; WDOGE depegged; PoC extracts **2,978.66 WBNB** (as dust via the pair) |
| Bug class | Broken invariant / bad WDOGE token math — WDOGE's `transfer`/pair interaction left the WDOGE/WBNB pair's reserves inconsistent (`balanceOf` ≠ `reserve`), so `skim`/`sync`/`swap` could be chained to extract WBNB |

## Sources (analysis articles)

1. **CertiK** — *Wiener DOGE Exploit*, 10 July 2022 — <https://certik.com/resources/blog/Br4j8oVnz9zKqW3okCyD9-wiener-doge-exploit>
2. **Beosin** — *Beosin's Analysis of the Wiener Doge Flash Loan Attack*, 25 April 2022 — <https://beosin.com/resources/beosins-analysis-of-the-wiener-doge-flash-loan-attack->

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. CertiK — "Wiener DOGE Exploit" (rewrite)

On **April 25 2022, at 8:33 AM UTC**, the **Wiener DOGE** project was exploited, causing a loss of **~30,000 USD**. The attacker exploited the **inconsistency between WDODGE's charging mechanism and the exchange pool** to launch the attack.

1. Took a flash loan of **2,900 BNB**;
2. Swapped 2,900 BNB for **6,638,066,501,837 WDOGE**. Status of LP: WDOGE 199,177,850,468; WBNB 2,978.
3. Sent **5,974,259,851,654 WDOGE** (some fees are taken from this amount) to the LP — the LP is now in imbalance since there are more WDOGE than BNB. Status of LP: WDOGE 5,178,624,112,169; WBNB 2,978.
4. Called the **`skim()`** function to retrieve **4,979,446,261,701 WDOGE**. When the LP sends tokens, it also has to pay the fees, which will **decrease the amount of WDOGE within the LP**. Since a large amount of WDOGE was sent by the attacker before calling `skim()`, the LP pays a large fee. This operation **emptied the amount of WDOGE within the LP**.
5. The attacker also called the **`sync()`** function to update the values in reserves within the LP. There are now few WDOGE and **2,978 BNB**, making the price of WDOGE very expensive compared to WBNB.
6. Swapped his remaining WDOGE to retrieve the **2,978 BNB**, repaid the flash loan and made a **profit of 78 BNB**.

---

## 2. Beosin — "Beosin's Analysis of the Wiener Doge Flash Loan Attack" (rewrite)

On **April 25, 2022**, according to Beosin EagleEye, Wiener Doge Token suffered a flash loan attack. Although the amount involved is small, Beosin still decided to share the analysis as the exploitation flow is a typical one. **Transaction hash:** `0x4f2005e3815c15d1a9abd8588dd1464769a00414a6b7adcbfd75a5331d378e1d`. **Hacker address:** `0x962f8b446de3e524cf99042149ebecc0130bcdbf`.

The hacker flash-loaned **2,900 BNB**, swapped **5,974,259,851,654 WDOGE** tokens from the WDOGE and BNB transaction pair, and then retransferred **4,979,446,261,701** tokens into the pair. The hacker then called the **`skim`** function to withdraw the excess WDOGE tokens from the pair, and due to the **deflationary nature of the tokens, 199,177,850,468 tokens are burned off at the same time** during the transfer from the pair to the attack address. At this point the **k-value of the transaction pair had been destroyed**, and the hacker used the remaining WDOGE tokens to successfully swap out the **2,978 BNB** within the pair and transferred the profited **78 BNB** to the profit address. In this attack the hacker exploited the deflationary nature of the tokens by having the pair **burn off a portion of the pair's tokens during the `skim`**, corrupting the calculation of the k-value. Beosin recommends deflationary tokens add a **fee exclusion for trading pairs** when interacting with them.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-Wdoge_exp` reproduces it at **BSC block 17,248,705**:

- Chained **`skim()`/`sync()`/`swap()`** on the WDOGE/WBNB pair (WDOGE `0x46bA8a59f4863Bd20a066Fd985B163235425B5F9`, pair `0xB3e708…`): the deflationary fee burning the pair's own balance on `skim` desynchronizes `balanceOf` from `reserve`, and `sync` rewrites the reserves so the remaining WDOGE buys out the WBNB side — PoC extraction **2,978,658,352,619,485,704,640 wei ≈ 2,978 WBNB** (the pair's WBNB reserve).
- Live: 2,900 BNB flash loan → 6,638,066,501,837 WDOGE → 5,974,259,851,654 back → `skim` 4,979,446,261,701 WDOGE (199,177,850,468 burned) → `sync` → swap → **2,978 BNB** out, **78.6 BNB profit (~$30.2K)**; attacker `0x962f8b446de3e524cf99042149ebecc0130bcdbf`, tx `0x4f2005e3…378e1d`.
- Registry notes: the pair is **not exempt** from WDOGE's transfer fee; the registry's "Bug class" reads: "WDOGE's `transfer`/pair interaction left the WDOGE/WBNB pair's reserves inconsistent (`balanceOf` ≠ `reserve`), so `skim`/`sync`/`swap` could be chained to extract WBNB."
