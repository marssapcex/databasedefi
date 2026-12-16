# 2022-06 — Harmony Horizon Bridge: compromised 2-of-5 multisig keys drain the Ethereum-side manager in 11 transactions (~$100M)

**Incident summary:** **Harmony**'s **Horizon Bridge** moved assets between Harmony's chain and Ethereum. On the Ethereum side, withdrawals were authorised by a **2-of-5 `MultiSigWallet`** (`0x715CdDa5e9Ad30A0cEd14940F9997EE611496De6`, Solidity v0.5.17) controlling the **`ERC20EthManager`** (`0x2dCCDB493827E15a5dC8f8b72147E6c4A5620857`) that held the bridge's tokens. On **23 June 2022** at **5:30 AM PST** (11:06 UTC per Rekt), an attacker with **two compromised owner keys** — `0xf845A7ee8477AD1FB4446651E548901a2635A915` (submitter) and `0x812d8622C6F3c45959439e7ede3C580dA06f8f25` (confirmer) — **submitted and confirmed withdrawals on their own**: 11 transactions drained **ETH, USDC, WBTC, USDT, DAI, BUSD, AAG, FXS, SUSHI, AAVE, WETH, FRAX** (~**$100M**). The registry PoC (`2022-06-Harmony_multisig_exp`, fork block **15,012,645**) reproduces one USDT leg: **9,981,000 USDT** (`9,981,000,000,000` raw) paid out by the manager on a **2-confirmation** multisig transaction from the two compromised owners (the recipient in the PoC is `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; live USDT-leg tx `0x27981c7289c372e601c9475e5b5466310be18ed10b59d1ac840145f6e7804c97`). Harmony's incident response found **no breach of its smart contracts** and no vulnerability in the Horizon platform: "private keys were compromised, leading to the breach of the Horizon bridge... The attacker was able to access and decrypt a number of these keys." Harmony believed **phishing/trojan software** (a developer-machine compromise) was involved and noted a vulnerability reported on 18 June in software packages used by its internal subgraph service; on **23 January 2023 the FBI attributed the theft to North Korea's Lazarus Group (APT38)**. The funds were swapped to ETH and remain in culprit address `0x0d043128146654c7683fbf30ac98d7b2285ded00`; **~96M USD** was laundered through **Tornado Cash** per Elliptic; the bridge was mitigated to a **4-of-5 multisig** afterwards. ~$1.4M was recovered.

| Field | Value |
|---|---|
| Date | 23 June 2022, 05:30 PST / 11:06 UTC (fork block **15,012,645**) |
| Chain / block | Ethereum mainnet (Ethereum-side manager) |
| Vulnerable contract | `ERC20EthManager` `0x2dCCDB493827E15a5dC8f8b72147E6c4A5620857` (Solidity v0.5.17, optimizer 200 runs); authorising `MultiSigWallet` (2-of-5) `0x715CdDa5e9Ad30A0cEd14940F9997EE611496De6` |
| Compromised owners | `0xf845A7ee8477AD1FB4446651E548901a2635A915` (submitter), `0x812d8622C6F3c45959439e7ede3C580dA06f8f25` (confirmer) |
| Attacker | recipient in PoC `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (the live attacker EOA on the real tx); culprit `0x0d043128146654c7683fbf30ac98d7b2285ded00` |
| Attack tx | 11 transactions (23 June 2022); USDT leg `0x27981c7289c372e601c9475e5b5466310be18ed10b59d1ac840145f6e7804c97` — 9,981,000 USDT |
| Loss | **~$100M** across ETH, USDC, WBTC, USDT, DAI, BUSD, AAG, FXS, SUSHI, AAVE, WETH, FRAX; **~$1.4M recovered**; ~$96M through Tornado Cash |
| Bug class | Private-key / signer compromise of a low-threshold multisig — not a code logic flaw; an operational / key-management failure compounded by a too-low `required` threshold |

## Sources (analysis articles)

1. **Harmony (Matthew Barrett)** — *Harmony's Horizon Bridge Hack*, 14 July 2022 — <https://medium.com/harmony-one/harmonys-horizon-bridge-hack-1e8d283b6d66>
2. **Rekt** — *Horizon Bridge by Harmony* (and the accompanying Liqtags `crypto-rekts` snapshot) — <https://rekt.news/harmony-rekt>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Harmony — "Harmony's Horizon Bridge Hack" (rewrite)

On **Thursday, June 23, 2022**, the Harmony Protocol team was notified of a malicious attack on its proprietary **Horizon Ethereum Bridge**. At **5:30 AM PST**, multiple transactions occurred that compromised the bridge, with **11 transactions** extracting tokens stored in the bridge. The estimated value at the time of the attack was approximately **$100 million USD**.

**Culprit 0x address:** `0x0d043128146654c7683fbf30ac98d7b2285ded00`.

The incident response team has found **no evidence in any breaches of our smart contract codes nor vulnerabilities on the Horizon platform**; the consensus layer of the Harmony blockchain remains secure. The incident response team has discovered evidence that **private keys were compromised**, leading to the breach of the Horizon bridge. **Funds were stolen on the Ethereum side of the bridge.** The private keys were encrypted and stored by Harmony, with the keys doubly encrypted via passphrase and a key management service, and **no single machine had access to multiple plaintext keys**. The attacker was able to access and decrypt a number of these keys, including those used to sign the unauthorized transactions, and took assets in the form of BUSD, USDC, ETH and WBTC. All assets were then swapped to ETH and remain on the hacker's account on the Ethereum network. No steps had been taken at that point by the hacker to anonymize ownership of these assets. At this time, the team has mitigated the Ethereum side of the Horizon bridge to a **4-of-5 multisig** since the incident and continues to enhance operations and infrastructure security.

---

## 2. Rekt — "Horizon Bridge by Harmony" (rewrite)

On **23 June 2022** an attacker drained about **$100 million** from **Horizon**, the cross-chain bridge of the Harmony blockchain. The bridge used a **2-of-5 multisig**, and with two of the private keys the attacker could **create and confirm transactions** extracting the funds. Harmony said it believed the attackers had used **phishing to trick at least one developer into installing trojan software**, and noted a vulnerability found on **18 June** in software packages used by its internal subgraph service. On **23 January 2023** the **FBI said North Korea's Lazarus Group (APT38)** was responsible for the theft. Elliptic traced about **$96 million** of the Harmony proceeds through **Tornado Cash**. Funds began moving at **11:06 UTC**, more than 14 hours before the theft was announced.

The exploit cut a $100M hole in Harmony and its users; the funds 42,000 ETH were being laundered via Tornado Cash. Per the crypto-rekts ledger: "Harmony's Horizon Bridge was exploited by an attacker resulting in losses of roughly $100M. The bridge was secured by a multisig wallet which needed **2 out of 5** wallets to confirm a transaction. The hacker gained control over 2 wallets which enabled the attacker to drain the funds of the bridge and transfer said funds to his wallet. The exploit resulted in the loss of: **ETH, USDC, WBTC, USDT, DAI, BUSD, AAG, FXS, SUSHI, AAVE, WETH, and FRAX**. The ONE token was not affected by this attack."

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-06-Harmony_multisig_exp` reproduces the **USDT leg** on a mainnet fork at block **15,012,645**:

- With the two compromised owner keys pranked — `0xf845A7ee8477AD1FB4446651E548901a2635A915` (submitter) and `0x812d8622C6F3c45959439e7ede3C580dA06f8f25` (confirmer) — the 2-of-5 `MultiSigWallet` `0x715CdDa5e9Ad30A0cEd14940F9997EE611496De6` executes a `submitTransaction` + `confirmTransaction`, and **`ERC20EthManager` `0x2dCCDB493827E15a5dC8f8b72147E6c4A5620857` pays out 9,981,000 USDT** (`9,981,000,000,000` raw) to the recipient (PoC `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; live USDT tx `0x27981c72…4c97`). Contracts are Solidity v0.5.17 (`+commit.d19bba13`), optimizer 200 runs.
- Live: **~$100M** across **11 transactions**; culprit `0x0d043128146654c7683fbf30ac98d7b2285ded00`; ~$96M via Tornado Cash; ~$1.4M returned; FBI/Lazarus attribution; bridge moved to 4-of-5.
- Registry notes: the registry's "Bug class" is **"private-key / signer compromise of a low-threshold multisig — not a code logic flaw; an operational / key-management failure compounded by a too-low `required` threshold."**
