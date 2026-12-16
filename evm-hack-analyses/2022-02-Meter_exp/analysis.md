# 2022-02 — Meter Passport: the ERC-20 handler trusted a "wrapped native token" transfer that never happened, minting ~$4.25M of unbacked BNB/WETH across four chains

**Incident summary:** **Meter Passport** is Meter's token bridge (an extension of ChainBridge). On **5 February 2022** its **ERC-20 Handler's `deposit` method** — extended by Meter with **auto-wrap/unwrap** for native gas tokens (ETH, BNB) — was exploited. The handler **assumed** that, if the token being bridged is a wrapped-native token, "it does not need to be burned or locked since the wrapped Native token is already unwrapped and the amount already transferred to the handler contract." The extension **did not block direct interaction with the wrapped ERC-20 tokens** and **did not verify the correct number of WETH actually transferred from the caller** — it trusted that the caller had deposited the wrapped native asset. An attacker could therefore call the ERC-20 `deposit` with a wrapped-native token and an arbitrary amount, with no real transfer, and the bridge's validators would **mint** the corresponding asset on the destination chain. PeckShield flagged ~**$4.3M** (incl. 1,391.24945169 ETH + 2.74068396 BTC) moved to Ethereum and into Tornado Cash. The attacker drained **3,632.8 BNB** from the BSC handler; minted **30,000 BNB.bsc** on Moonriver and sold them on SushiSwap for **338.8 ETH** (crashing Moonriver BNB by ~77%); drained **422.5 ETH** from the Ethereum handler; and minted **1,500 WETH.eth** on Meter Network to sell for **398,850 BUSD.bsc** and **2.74 WBTC.eth** on Voltswap. Overall **~$4.25M** stolen, converted to ~1,400 ETH + 2 BTC and deposited into Tornado Cash on Ethereum. The ripple hit **Hundred Finance** on Moonriver, which lost ~$2.135M in FRAX loans borrowed against the unbacked BNB. Meter paused all bridge operations by 4 PM UTC (attack began 2:30 PM UTC), but the attacker withdrew funds from Meter Network first. The registry PoC replays an attack at Moonriver block **1,442,490** via `AnyswapV5ERC20` `0x639A647fbe20b6c8ac19E48E2de44ea792c62c5C`, attack tx `0x5a87c24d…0591`.

| Field | Value |
|---|---|
| Date | 5 February 2022 (attack began 2:30 PM UTC; fork block **1,442,490**) |
| Chain / block | Moonriver (PoC fork), with the incident spanning Ethereum, BSC, Moonriver, Meter Network |
| Vulnerable contract | Meter Passport **ERC-20 Handler** (`deposit`) — auto-wrap/unwrap extension for native tokens; registry PoC token: Meter's wrapped token `AnyswapV5ERC20` `0x639A647fbe20b6c8ac19E48E2de44ea792c62c5C` |
| Attacker | EOA `0x8d3d13cac607B7297Ff61A5E1E71072758AF4D01` |
| Attack tx | Moonriver `0x5a87c24d0665c8f67958099d1ad22e39a03aa08d47d00b7276b8d42294ee0591` |
| Loss | **~$4.25M** (PeckShield ~$4.3M incl. 1,391.25 ETH + 2.7407 BTC); **3,632.8 BNB** (BSC handler) + **422.5 ETH** (Ethereum handler) + 30,000 BNB.bsc minted (→338.8 ETH) + 1,500 WETH.eth minted (→398,850 BUSD + 2.74 WBTC); ripple: Hundred Finance lost $2.135M in FRAX |
| Bug class | Bridge message validation — trusted "already transferred" assumption for wrapped-native tokens without checking the actual transfer/amount |

## Sources (analysis articles)

1. **Meter.io (Alo)** — *Post Mortem Report — Meter Passport*, 18 February 2022 — <https://medium.com/meter-io/post-mortem-report-meter-passport-12af6b50393d>
2. **PeckShield** — *@Meter_IO hacked ~$4.3M*, 5–6 February 2022 — <https://x.com/peckshield/status/1490121762847092736>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Meter.io — "Post Mortem Report — Meter Passport" (rewrite)

Dear community — the events unfolding on **5th February** were heart-wrenching. The exploit was a setback to our cross-chain interoperability solution, Meter Passport, and to our commitment to user funds. The attacker was able to withdraw funds totaling around **USD 4.25 million** through attacks on multiple networks (**Ethereum, Moonriver, Binance Smart Chain and Meter**) and protocols (**Voltswap** on Meter Network, **Sushiswap** on Moonriver). The ripple effects of the exploit were observed in the **Hundred Finance** protocol on Moonriver. As a direct result, the ETH and BNB assets deployed by Meter Passport are no longer backed 1:1; all other assets deployed by Meter Passport are fully backed and safe.

**The vulnerability.** The `deposit` method of the **ERC20 Handler** contracts on Meter Passport had the ability to **automatically wrap and unwrap native gas tokens like BNB and ETH** to enhance user experience. However, the implementation of this functionality introduced a vulnerability. This deposit method **assumed that if the token being bridged is a wrapped Native token, then it does not need to be burned or locked since the wrapped Native token is already unwrapped and the amount already transferred to the handler contract.** The vulnerability in the ERC20 Handler was notified through Meter's official Twitter immediately following the incident; users can also read independent reports by Rekt HQ and PeckShield.

**The exploit** — overview:
1. The attacker exploited the ERC20 handler vulnerability to **drain the 3,632.8 BNB** deposited into the ERC20 handler on BSC.
2. The attacker **minted 30,000 BNB.bsc on Moonriver** and sold the tokens on Sushiswap to **drain 338.8 ETH** from the ETH-BNB.bsc pool.
3. The attacker **drained the ERC20 handler on Ethereum for 422.5 ETH**.
4. The attacker **minted 1,500 WETH.eth on Meter Network** to sell for **398,850 BUSD.bsc** and **2.74 WBTC.eth** on Voltswap.
5. Overall, the attacker was able to steal **1,400 ETH and 2 BTC** and deposit them into Tornado Cash on Ethereum, amounting to **$4.25 million**. The ripple led to Hundred Finance losing **2.135 million in FRAX loans** taken on the unbacked BNB asset.

**Timeline.** *4 PM UTC:* the attack initiated at 2:30 PM UTC and all bridge operations across networks were paused by 4 PM UTC; however, the attacker was able to withdraw funds from Meter Network before operations could be paused. *4:30 PM UTC:* Meter identified that the attacker exploited the vulnerability in the ERC20 Handler and confirmed that assets other than BNB and ETH across networks were safe.

**Compensation.** Later updates (12 March 2022): a governance proposal passed (Meter Foundation not part of the vote): affected users will **not** be compensated in MTRG tokens; compensation will be paid in USD terms from Meter Foundation revenues and future fundraising. *3 April 2022:* PASS tokens were distributed to affected users on Meter Network; each PASS token represents the Foundation's USD liability to the user; the tokens are transferable, with repurchase driven by revenues and future fundraising.

---

## 2. PeckShield — alert (rewrite)

PeckShield (5–6 February 2022): "The @Meter_IO is hacked with the loss of **~$4.3M** (including **1,391.24945169 ETH + 2.74068396 BTC**). The extension over the original (unaffected) ChainBridge introduces a **false deposit** issue!!!" PeckShield's subsequent tracking noted the attacker converted the stolen assets to ETH/BTC and sent them to **Tornado Cash** on Ethereum.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-02-Meter_exp` reproduces the attack on a Moonriver fork at block **1,442,490**:

- The PoC calls the bridge's ERC-20 `deposit` path with Meter's wrapped token `AnyswapV5ERC20` `0x639A647fbe20b6c8ac19E48E2de44ea792c62c5C` as the asset — the auto-wrap handler treats it as an already-unwrapped native token and **mints unbacked BNB.bsc/WETH on the destination chain** without verifying any transfer; the PoC's attack tx is `0x5a87c24d0665c8f67958099d1ad22e39a03aa08d47d00b7276b8d42294ee0591`.
- Live impact: **3,632.8 BNB** (BSC handler) + **422.5 ETH** (Ethereum handler) + **30,000 BNB.bsc** minted (→338.8 ETH on Sushiswap) + **1,500 WETH.eth** minted (→398,850 BUSD + 2.74 WBTC on Voltswap) — total **~$4.25M**; ripple to Hundred Finance: **2.135M FRAX**.
- Registry notes: attacker EOA `0x8d3d13cac607B7297Ff61A5E1E71072758AF4D01`; PeckShield's figure ~$4.3M incl. 1,391.25 ETH + 2.7407 BTC moved to Tornado Cash.
