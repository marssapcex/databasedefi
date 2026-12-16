# 2022-06 — XCarnival: `pledgeAndBorrow` doesn't check the `xToken` argument or clear the order after withdrawal, so the same Bored Ape is "borrowed against" 33 times and 3,087 ETH is drained

**Incident summary:** **XCarnival** is an NFT lending protocol on Ethereum: users pledge NFTs into the **`XNFT`** manager (`0xb14B3b9682990ccC16F52eB04146C3ceAB01169A`, impl `0x39360aC1239a0b98Cb8076d4135d0f72b7Fd9909`) and borrow ETH from the **`XToken`/xETH** pool (`0xB38707E31C813f832ef71c70731ed80B45b85b2d`, impl `0x5417Da20ac8157dd5C07230Cfc2B226FdcFC5663`) — with `P2Controller` (`0x...`) as the risk engine. On **23 June 2022** (block **15,028,846**) an attacker (`0xb7CBB4d43F1e08327A90B32A8417688C9D0B800a`, funded from Tornado Cash; attack contract `0xf70f691d30ce23786cfb3a1522cfd76d159aca8d`) exploited **two missing checks**:
1. **`pledgeAndBorrow` forwards a caller-supplied `xToken` address** to `IXToken(xToken).borrow(...)` **without verifying it is a protocol-listed XToken** — the attacker **passes a fake/malicious XToken contract** (or a self-deployed one) so the "borrow" half of pledge-and-borrow is a no-op with **`quantity = 0`**; `XNFT` nonetheless records an **orderID** (e.g. 43) as though collateral were posted and borrowed against.
2. After the **NFT collateral (e.g. BAYC #5110, bought on OpenSea) is withdrawn** from `XNFT` by the controller (the order is not cancelled/cleared — `order.isWithdraw` is never checked in the borrow path; see the XToken.borrow analysis: the missing check on `order.isWithdraw` lets the same collateral be re-pledged repeatedly), **the phantom orderID remains as a loan voucher**. The attacker then calls the real **xETH `borrow()`** which validates via `controller.borrowAllowed()` — the order is still valid — and **repeats** the pledge → withdraw → borrow cycle. **33 orders × 36 ETH = 1,188 ETH** drained in the registry's single forked transaction; the live incident drained **3,087 ETH (~$3.87M)** in multiple transactions (first `pledge` leg tx `0x422e7b0a449deba30bfe922b5c34282efbdbf860205ff04b14fd8129c5b91433`; first `Start`/borrow leg `0xabfcfaf3620bbb2d41a3ffea6e31e93b9b5f61c061b9cfc5a53c74ebe890294d`).

**Aftermath:** XCarnival contacted the hacker on-chain; it initially offered a **$300,000 bounty**, then raised to **half of the stolen funds — and the hacker returned 1,500 ETH ($1.8M)** plus the 120 ETH taken from Tornado Cash to fund the exploit; XCarnival said it would not pursue law enforcement. The Block: **"The core issue was a vulnerability that allowed the attacker to borrow multiple times against the same NFT collateral."** "They bought BAYC #5110 on OpenSea... the general controller gives the NFT to other horses (child contracts)..." (CoinYuppie's walkthrough). Registry notes: compilers Solidity v0.8.2 (optimizer 200 runs) for XNFT, XToken, P2Controller and the proxies.

| Field | Value |
|---|---|
| Date | 23 June 2022 (fork block **15,028,846**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contracts | XCarnival `XNFT` `0xb14B3b9682990ccC16F52eB04146C3ceAB01169A` (impl `0x39360aC1239a0b98Cb8076d4135d0f72b7Fd9909`); `XToken` (xETH) `0xB38707E31C813f832ef71c70731ed80B45b85b2d` (impl `0x5417Da20ac8157dd5C07230Cfc2B226FdcFC5663`); `P2Controller` |
| Attacker | EOA `0xb7CBB4d43F1e08327A90B32A8417688C9D0B800a`; contract `0xf70f691d30ce23786cfb3a1522cfd76d159aca8d` (deploys 33 child `payloadContract`s) |
| Attack tx | `0x422e7b0a449deba30bfe922b5c34282efbdbf860205ff04b14fd8129c5b91433` (first `pledge`); `0xabfcfaf3620bbb2d41a3ffea6e31e93b9b5f61c061b9cfc5a53c74ebe890294d` (first borrow) |
| Loss | **3,087 ETH (~$3.87M)** live; 1,500 ETH returned, 120 ETH from Tornado returned; PoC: 33 orders × 36 ETH = **1,188 ETH** |
| Bug class | Untrusted callee / missing input validation — `pledgeAndBorrow` forwards a caller-supplied `xToken` address to `IXToken(xToken).borrow(...)` without verifying it is a protocol-listed XToken, so the "borrow" half of pledge-and-borrow can be made a no-op and the order is left as phantom collateral |

## Sources (analysis articles)

1. **The Block** — *Hacker returns half of the $3.8 million they stole from NFT lender XCarnival*, 27 June 2022 — <https://www.theblock.co/news/regulation/2022-06-27-hacker-returns-half-of-the-3-8-million-they-stole-from-nft-lender-xcarnival-154299>
2. **CoinYuppie** — *Analysis of 3000 ETH stolen from NFT lending platform XCarnival*, 27 June 2022 — <https://coinyuppie.com/analysis-of-3000-eth-stolen-from-nft-lending-platform-xcarnival/>
3. **s3cunda** — *Xcarnical 攻击事件分析*, 28 June 2022 — <https://s3cunda.github.io/2022/06/28/XCarnical-%E6%94%BB%E5%87%BB%E4%BA%8B%E4%BB%B6%E5%88%86%E6%9E%90.html>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. The Block — "Hacker returns half of the $3.8 million" (rewrite)

**XCarnival**, an NFT lending pool, lost **3,087 ETH to an exploit on Sunday** (26 June 2022 in some reports; the registry pins the fork at 23 June). The hacker who exploited the NFT lending pool for **3,087 ETH ($3.8 million)** has **returned half of the loot**, according to on-chain security researcher and ZenGo co-founder Tal Be'ery. As an NFT lending pool, XCarnival enables users to borrow funds using their collectibles as collateral. "**The core issue was a vulnerability that allowed the attacker to borrow multiple times against the same NFT collateral**," Be'ery told The Block. The hacker deposited one NFT, **Bored Ape #5110**, as collateral to borrow funds. Normally, the Bored Ape used as collateral should be locked up by the protocol until repayment of the loan occurs. The hacker was, however, able to **withdraw the Bored Ape collateral without repaying the loan and use it to take another loan**. This action was **repeated several times**, draining 3,087 ETH from the protocol.

XCarnival contacted the hacker after the incident via on-chain messages calling for a return of the funds. The NFT lending pool initially offered a **$300,000 bounty** in exchange for the stolen funds; XCarnival then **increased its offer to half of the stolen amount, which the hacker obliged**. The hacker's wallet still has **1,500 ETH ($1.8 million)** as of the time of publishing. The remaining **120 ETH**, withdrawn from Tornado Cash to carry out the exploit, has been returned. The NFT lender promised not to pursue law enforcement action against the hacker if they returned half of the stolen funds.

---

## 2. CoinYuppie — "Analysis of 3000 ETH stolen from NFT lending platform XCarnival" (rewrite)

**xNFT**, NFT manager (`0xb14b3b9682990ccc16f52eb04146c3ceab01169a`); **P2Controller**, a validator for many lending constraints. The hacker `0xb7cbb4d43f1e08327a90b32a8417688c9d0b800a` took the bad start money from **Tornado**, then bought **#BAYC 5110 on OpenSea**. First, the master controller transfers the BAYC to a certain "horse" (child contract, e.g. `0x5338…`). Then the attacker calls the **`pledgeAndBorrow()`** function in xNFT (mortgage and loan): the collateral is BAYC, but **nothing is loaned** — the loan is a **fake xToken contract deployed by the master controller, with quantity 0**. This step generates an **orderID (43)**.

Then the attacker takes out the NFT that was just pledged, and returns it to the general controller; the controller gives the NFT to other horses. In such a left-handed right-handed cycle, the hacker creates **dozens of orderIDs**, which can then be used as **loan certificates**. The buggy xNFT **did not revoke the voucher orderID after taking out the collateral**. Next, the master contract asks all the horses to **borrow money from the xETH contract in turn** — the attack is complete: the hackers used "air" to borrow real money (the NFT collateral was taken out long ago). In xETH, **`borrow()` will call `borrowInternal()` and then call `controller.borrowAllowed()`** to verify that the orderID is valid.

---

## 3. s3cunda — "Xcarnical attack analysis" (rewrite)

Collateral NFTs held in the XNFT contract can be used as collateral to take loans from the **XToken** contract (currently only ETH is supported as the lending asset). When doing pledge-and-borrow, the protocol calculates the collateral's price and updates TLV and other account state checks. The vulnerability is in the **`XToken.borrow`** function: before the earlier loan-legality check, it **does not check the `order.isWithdraw` field**, so the attacker can reuse an NFT that has already been withdrawn as collateral for borrowing. In `borrowAllowed(address xToken, uint256 orderId, address borrower, uint256 borrowAmount)`, since XCarnival's lending info is stored in the `order` struct and an orderId-indexed dictionary, the bug is a **missing check on a field of the `order` struct**. Each borrowing action makes that order unable to borrow more ETH, so the attack repeats pledge → withdraw → borrow multiple times. Two of the associated attack txs: pledge & withdraw `0x61a6a8936afab47a3f2750e1ea40ac63430a01dd4f53a933e1c25e737dd32b2f`; borrow `0x51cbfd46f21afb44da4fa971f220bd28a14530e1d5da5009cfbdfee012e57e35`. The attacker first deployed a custom XToken and passed it as a parameter of `pledgeAndBorrow` (which can stand in for the fake xToken), then generated the attack contract, did the pledge and withdrawal, and in a second transaction did the borrow. The attacker repeated the steps many times, profiting **3,087 ETH, about $3.8 million**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-06-XCarnival_exp` forks mainnet at block **15,028,846** and reproduces the cycle:

- **`pledgeAndBorrow`** is called with a **caller-supplied `xToken`** (not verified against the protocol's list) so the borrow side is a **no-op** (`quantity = 0`), leaving a **valid orderID**; the same NFT is then withdrawn and pledged again. With **33 orders × 36 ETH** the PoC drains **1,188 ETH** from the xETH lending pool in a single forked transaction.
- Live: **3,087 ETH (~$3.87M)**; attacker `0xb7CBB4d43F1e08327A90B32A8417688C9D0B800a`, contract `0xf70f691d30ce23786cfb3a1522cfd76d159aca8d`; txs `0x422e7b0a…1433` and `0xabfcfaf3…294d`; half the loot (**1,500 ETH**) returned after a bounty offer escalating to 50%; 120 ETH from Tornado Cash returned.
- Registry notes: XNFT/XToken/P2Controller and proxies Solidity v0.8.2 (`+commit.661d1103`), optimizer 200 runs.
