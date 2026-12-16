# 2022-05 — Fortress Loans: a 400,000-FTS quorum bought for ~$18K passes Proposal 11 (FTS collateral factor 0 → 0.7) and the unstaked Umbrella oracle lets the attacker borrow ~$3M with 100 FTS

**Incident summary:** **Fortress Loans** is a **Compound-v2 fork** lending protocol on **BSC** (Unitroller `0x67340Bd16ee5649A37015138B3393Eb5ad17c195`, 13 fToken markets). On **8 May 2022** (08:34:42 PM UTC) the attacker executed a **governance-capture + oracle-poison attack** in three steps, for a total loss of **~$3M (1,048 ETH + 400,000 DAI)**:

1. **Governance takeover.** The attacker (`0xA6AF2872176320015f8ddB2ba013B38Cb35d22Ad`) created and funded an EOA, and **5 days earlier** submitted **Proposal 11** (`0x12bea43496f35e7d92fb91bf2807b1c95fcc6fedb062d66678c0b5cfe07cc002`) to Fortress **`GovernorAlpha`** (`0xE79ecdb7fedd413e697f083982bac29e93d86b2e`). The protocol's **quorum is 400,000 FTS**, which at FTS's low price cost the attacker **only ~11 ETH (~$18,000)** to buy more than 400,000 FTS — enough to vote the proposal through (voted 2 days before the attack: `0x83a4f…`). Proposal 11 **added FTS as collateral with a collateral factor of 700,000,000,000,000,000 (0.7)** in the configuration, and changed the oracle used by the loan contract so that the FTS price would be accepted even with zero voting power.
2. **Oracle poisoning.** The attacker also called **`submit()`** on the **Umbrella `Chain`** contract (`0xc11B687cd6061A6516E23769E4657b6EfA25d78E`), where the deployment had **`requiredSignatures` bypassable and the power check disabled** — the attacker's own price feed could get accepted into Fortress `FortressPriceOracle` (`0x00fcf33bfa9e3ff791b2b819ab2446861a318285`).
3. **Borrow.** With FTS now counted as collateral at 0.7 factor and the oracle reporting the attacker's price, the attacker's contract (`0xcD337b920678cF35143322Ab31ab8977C3463a45`) provided **100 FTS as collateral** and minted **4,999.9 fFTS** (per Fairyproof's count) — then **borrowed the whole pool**: **1,048.1 ETH ($2,575,799) + 400,000 DAI ($400,205) ≈ $2,976,004** stolen. Borrowed assets (BNB, BUSD, BTCB, ETH) were swapped for DAI/ETH, **bridged from BSC to Ethereum via Celer Network's cBridge**, and sent to **Tornado Cash**. Attack tx (Proposal 11 execute + oracle poison + drain): `0x13d19809b19ac512da6d110764caee75e2157ea62cb70937c8d9471afcb061bf` at block **17,634,663**. Fortress said it was "absolutely devastated", asked the community not to deposit, and appealed for help reclaiming funds. The registry's Foundry PoC (`2022-05-FortressLoans_exp`) replays the BSC side (attacker EOA `0xA6AF2872176320015f8ddB2ba013B38Cb35d22Ad`, contract `0xcD337b92…3a45`) and shows **3,012,459.84 USDT** in stolen-equivalent value on the BSC leg, later bridged via cBridge and swapped to ETH/DAI. This was one of the first **DAO governance** exploits after the same-day Beanstalk attack.

| Field | Value |
|---|---|
| Date | 8 May 2022, 20:34:42 UTC (fork block **17,634,663**) |
| Chain / block | BSC (with Ethereum-side laundering; ETH price ~$2,458) |
| Vulnerable contracts | Fortress `GovernorAlpha` `0xE79ecdb7fedd413e697f083982bac29e93d86b2e`; `FortressPriceOracle` `0x00fcf33bfa9e3ff791b2b819ab2446861a318285`; Umbrella `Chain` `0xc11B687cd6061A6516E23769E4657b6EfA25d78E`; Unitroller `0x67340Bd16ee5649A37015138B3393Eb5ad17c195` |
| Attacker | `0xA6AF2872176320015f8ddB2ba013B38Cb35d22Ad`; attack contract `0xcD337b920678cF35143322Ab31ab8977C3463a45` |
| Attack tx | `0x13d19809b19ac512da6d110764caee75e2157ea62cb70937c8d9471afcb061bf` (Proposal 11 execute + oracle poison + drain); proposal `0x12bea434…cc002`; vote `0x83a4f…` |
| Loss | **~$2.976M–$3M** — **1,048.1 ETH ($2,575,799) + 400,000 DAI ($400,205)**; PoC BSC side: **3,012,459.84 USDT** |
| Bug class | Low-governance-quorum takeover → governance-mutated oracle feed → unbounded over-borrow against worthless collateral (FTS collateral factor 0→0.7 + oracle with disabled signature/power checks) |

## Sources (analysis articles)

1. **CertiK** — *Fortress Loans Incident Analysis*, 29 June 2022 — <https://www.certik.com/blog/fortress-loans-exploit>
2. **Fairyproof** — *Fairyproof's Analysis of the Attack on Fortress Protocol*, 9 May 2022 — <https://medium.com/coinmonks/fairyproofs-analysis-of-the-attack-on-fortress-protocol-6fb2df687845>
3. **CryptoPotato** — *Fortress Protocol Hacked for $3 Million, Drained of All Funds*, 9 May 2022 — <https://cryptopotato.com/fortress-protocol-hacked-for-3-million-drained-of-all-funds/>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. CertiK — "Fortress Loans Incident Analysis" (rewrite)

On **May 8, 2022 at 08:34:42 PM UTC**, Fortress Loans was the victim of an **oracle manipulation and a DAO manipulation attack**. **1,048.1 ETH ($2,575,799) and 400,000 DAI ($400,205)** were taken, bridged from BSC to ETH and later sent to **Tornado Cash** — approximately **$2,976,004** stolen.

1. The attacker created and funded an EOA (`0x0db3b…`) to propose to the Fortress **GovernorAlpha** contract (`0xe79ecd…`); the proposal ID is **11**, `0x12bea…`.
2. The attacker then voted on this proposal: `0x83a4f…`.
3. Proposal 11 is thus **executed to add FTS token collateral** with collateral factor `700000000000000000`, which allows the attacker to make profits in the following steps.
4. The attacker also **manipulated the oracle** by calling **`submit()`** in the Chain smart contract, where the `requiredSignatures` can be bypassed and the power check is disabled in the deployment.
5. The attacker then provided **100 FTS** as collateral through attack contract `0xcd337…` and borrowed huge amounts of other tokens in return.

The first vulnerability is a **design flaw in the governance contract**: it can execute a succeeded proposal to modify lending-related configuration (i.e., adding a collateral and its corresponding collateral factor). However, to successfully execute the proposal the minimum FTS required to vote is **400,000**. As the price of FTS was low, the attacker swapped **~11 ETH for over 400,000 FTS** tokens, and with them could create a malicious proposal and successfully execute it.

---

## 2. Fairyproof — "Analysis of the Attack on Fortress Protocol" (rewrite)

On **May 8, 2022**, **Fortress Protocol**, a DeFi application deployed on the BNB Chain, suffered from a **governance attack**. In this incident, **1,048 ETH and 400,000 DAI** were exploited, totally valued at **$3 million**. The attacker's address was `0xA6AF2872176320015f8ddB2ba013B38Cb35d22Ad` on the BNB Chain. The attacker deployed a contract to submit a proposal (**proposal ID: 11**) to modify the parameters of the CollateralFactor contract **5 days prior** to the attack (`0x12bea43496f35e7d92fb91bf2807b1c95fcc6fedb062d66678c0b5cfe07cc002`). The attacker voted for the project **2 days before** the attack; according to the governance rules, the proposal would be executed 2 days after it was passed. At **8 AM on May 8 UTC**, the attacker launched the attack by executing the proposal to successfully modify the CollateralFactor's parameters.

After the parameters were modified, the attacker could **mint many fFTS tokens by depositing only a small number of FTS tokens as collateral**. In this incident the attacker minted **4,999.9 fFTS tokens** and used them as collateral to borrow crypto assets including BNBs, BUSDs, BTCBs, and ETHs; the attacker exchanged these borrowed assets for DAIs and ETHs, transferred the DAIs and ETHs from the BNB Chain to Ethereum via **Celer Network's cross-chain bridge**, and cashed them out via **Tornado Cash**. This is another typical governance attack (after the attack on Beanstalk and Rari Capital). Fairyproof reminds DAO-governed projects to be careful with the design of governance rules and mechanisms.

---

## 3. CryptoPotato — "Fortress Protocol Hacked for $3 Million" (rewrite)

Blockchain security firm **CertiK** shared information about the hack. It began with the hacker using ETH to purchase a substantial amount of **FTS**. The **quorum votes on Fortress Loans' governance contract is 400,000 FTS** — worth just **$18,000** at the time of the hack and representing a smaller number of tokens than the attacker held. The attacker held the authority to pass any protocol-change proposal. He passed **proposal ID 11**, which **changed the collateral factor on FTS tokens within loan contracts from 0 to 700,000,000,000,000,000**. He also updated the price oracle used by the loan contract such that the token's price would update **even if voting power was zero**. "With these updates, the value of the attacker's collateral (FTS) was raised significantly, so the attacker was able to borrow large amounts of other tokens from the loan contracts," explained CertiK. The attacker used his remaining FTS to borrow a massive number of tokens, converting them to **over 1,000 ETH and over 400,000 DAI — worth over $3 million**. He deployed a **self-destruct mechanism** encoded into his malicious smart contract and swiftly transferred the stolen goods to Tornado Cash. The Fortress protocol team said it was "absolutely devastated", called on the community **not to deposit any assets** into Fortress, and asked all partners for help reclaiming the funds. Both the ETH required to purchase the FTS and the stolen goods went through Tornado Cash.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-05-FortressLoans_exp` bundles a Foundry reproduction forked at **BSC block 17,634,663**:

- The attacker EOA `0xA6AF2872176320015f8ddB2ba013B38Cb35d22Ad` / contract `0xcD337b920678cF35143322Ab31ab8977C3463a45` executes **Proposal 11** (`0x12bea…`) to add FTS collateral with CF `0.7`, poisons the oracle via Umbrella `Chain`'s `submit()` (signatures bypassable, power check disabled), deposits **100 FTS**, mints **4,999.9 fFTS**, and borrows the protocol's assets — the PoC's BSC-side extraction is **3,012,459.84 USDT**-equivalent, bridged via cBridge and swapped to ETH/DAI.
- Live: **1,048.1 ETH + 400,000 DAI ≈ $2,976,004**; tx `0x13d19809…61bf`; compilers: `GovernorAlpha`/`FortressPriceOracle` v0.5.17, `Chain` v0.6.8, `PriceFeed` v0.6.11; quorum 400,000 FTS bought for ~11 ETH (~$18,000); funds through Tornado Cash.
- Registry notes: Fortress Loans is a Compound-V2 fork with **13 fToken markets** behind Unitroller `0x67340Bd16ee5649A37015138B3393Eb5ad17c195`.
