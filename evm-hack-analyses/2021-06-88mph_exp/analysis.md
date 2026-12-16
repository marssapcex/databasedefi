# 2021-06 — 88mph: an unprotected `init()` on the deposit-NFT contract, caught by a whitehat before anyone exploited it

**Incident summary:** 88mph is a fixed-rate lending protocol on Ethereum. Each depositor receives an ERC-721 **Pool Deposit NFT** that represents their position; the NFT contract has privileged `mint()` and `burn()` functions callable by the pool, and is initialised via a separate `init(address,string,string)` function. That `init()` **lacked both an `onlyOwner` guard and a one-time `initializer` check** — it could be called again by anyone at any time, and it called `_transferOwnership(msg.sender)`. On **7 June 2021** Ashiq Amien of **iosiro** disclosed through **Immunefi** that anyone could re-initialise the NFT contract, seize ownership, burn a user's deposit NFT and re-mint it to themselves, then call the pool's `earlyWithdraw(nftId, …)` to take the underlying deposit. Three pools were affected: **yaLINK**, **CRV:STETH** and **CRV:RENWBTC** (over **$6.5M** at risk, mostly crvRenWBTC). The 88mph team restricted the vulnerable functionality within **2 hours** by pointing the pools' `mphMinter` at a reverting dummy contract, and **the next day (8 June, 21:46 UTC)** ran the exploit against their own contracts from a **whitehat contract (`0x7fdef304e2d4b464a745042f8db5abad277d3f11`)** submitted via Taichi's private transaction service to avoid front-running, then returned all funds to users. iosiro received a **$42,069** bounty. There was no loss — this was a disclosure, not a theft; the registry entry `2021-06-88mph_exp` reproduces the takeover on a fork.

| Field | Value |
|---|---|
| Date | Disclosed 7 June 2021; whitehack executed 8 June 2021 21:46 UTC |
| Chain / block | Ethereum mainnet; registry PoC forks at block **12,516,705** (≈ May 2021) |
| Vulnerable contract | 88mph `NFT` clone — `0xF0b7DE03134857391d8D43Ed48e20EDF21461097` (Solidity v0.5.17, optimizer 200 runs); `init(address,string,string)` at `contracts/NFT.sol:39–57` |
| Legitimate owner pre-exploit | `0x904F81EFF3c35877865810CCA9a63f2D9cB7D4DD` (88mph factory/deployer) |
| Affected pools | yaLINK (`0x904F81EFF3c35877865810CCA9a63f2D9cB7D4DD` / deposit `0xF0b7DE…1097`), CRV:STETH (`0x303CB7Ede0c3AD99CE017CDC3aBAcD65164Ff486` / `0x6a76f1c362f2C871BEB9d930c9eFd02B07841A28`), CRV:RENWBTC (`0x22E6b9A65163CE1225D1F65EF7942a979d093039` / `0xa08b1215ff7Ad33fa431E35569F95F684Cd9Bf9c`) |
| Attacker (PoC) / whitehat | PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; whitehat exploit contract `0x7fdef304e2d4b464a745042f8db5abad277d3f11`; treasury `0x56f34826Cc63151f74FA8f701E4f73C5EAae52AD` |
| Attack tx | Whitehack txs from `0x7fdef304e2d4b464a745042f8db5abad277d3f11` (submitted via Taichi) |
| Loss | $0 (no funds lost; >$6.5M was at risk); bounty $42,069 to iosiro |
| Bug class | Missing initializer / access control on a clone's `init()` (CWE-665 improper initialisation → privilege escalation) |

## Sources (analysis articles)

1. **iosiro (Ashiq Amien)** — *Critical Bug Identified in 88mph Awarded with $42,069 Bounty*, 15 June 2021 — <https://www.iosiro.com/blog/88mph-bug-bounty-post-mortem>
2. **Immunefi** — *88mph Function Initialization Bugfix Review*, 14 June 2021 — <https://medium.com/immunefi/88mph-function-initialization-bug-fix-postmortem-c3a2282894d3>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. iosiro — "Critical Bug Identified in 88mph Awarded with $42,069 Bounty" (rewrite)

### Introduction

On 7 June 2021, Ashiq Amien, a security researcher at iosiro, identified a critical bug in the fixed-interest-rate lending protocol **88mph**. The bug was reported to 88mph through **Immunefi** for a bounty of **$42,069** — nice.

The bug was an initialisation bug in 88mph's NFT contract that allowed anyone to claim ownership of the contract and steal the underlying assets. The 88mph team responded quickly: restricting access to the vulnerable functionality **within 2 hours** and extracting the funds to the treasury **within 24 hours**. Three pools were affected:

- **yaLINK** — Pool Deposit `0xF0b7DE03134857391d8D43Ed48e20EDF21461097`, Pool `0x904F81EFF3c35877865810CCA9a63f2D9cB7D4DD`
- **CRV:STETH** — Pool Deposit `0x6a76f1c362f2C871BEB9d930c9eFd02B07841A28`, Pool `0x303CB7Ede0c3AD99CE017CDC3aBAcD65164Ff486`
- **CRV:RENWBTC** — Pool Deposit `0xa08b1215ff7Ad33fa431E35569F95F684Cd9Bf9c`, Pool `0x22E6b9A65163CE1225D1F65EF7942a979d093039`

At the time of disclosure, an attacker would have been able to steal **over $6.5 million USD** of user assets.

### Bug details

Most contracts are initialised through their constructor, which cannot be called again after deployment. Where a contract sits behind a proxy, an initializer function replaces the constructor — but unlike constructors, initialisers must validate that they run only once. The 88mph NFT contract, which represents user deposits into the `DInterestWithDepositFee` pools, did not perform this check. As a result it could be re-initialised, which set the owner of the contract to the calling address. An attacker could use that to access privileged functions — minting and burning NFTs — and immediately withdraw the assets underlying users' deposits by burning and re-minting the user's NFT to themselves. In addition, an attacker could:

- change the contract metadata via `setContractURI()`, `setTokenURI()` and `setBaseURI()`;
- temporarily brick pool functions that use `_deposit()`, since the pool would no longer be the contract owner;
- burn another user's deposit NFT, preventing withdrawal and permanently locking their funds;
- permanently brick pool functions that use `_deposit()` by minting an NFT without depositing money — because of the discrepancy between NFT ID and the number of deposits made to the pool.

A proof of concept (a Hardhat test impersonating an MPH holder and pointing at the mainnet pools) takes over the CRV:RENWBTC NFT contract with `init(newOwner, "takeover", "TO")`, calls `burn(25)` and `mint(thief, 25)`, then calls `crvrenbtcPool.earlyWithdraw(25, 3)` to redeem crvRenWBTC. (In the PoC the impersonated account had to hold MPH because withdrawal pays a reward.)

### Damage control

With the funds at risk, a war room determined the mitigation: **brick the contract** to stop any movement of funds. Since the pool's `deposit` and `withdrawal` functions both call an external `mphMinter` contract, the owner could point it at a dummy contract to brick the functions. To keep `_withdraw()` usable for recovery, `takeBackDepositorReward()` was whitelisted to a whitehat address. This bought time to design the recovery.

The next day the 88mph team wrote a **whitehat contract** (`0x7fdef304e2d4b464a745042f8db5abad277d3f11`) implementing the exploit: take ownership of the NFT contract, burn a user's deposit NFT, re-mint it for themselves, then redeem the underlying. After simulation, the transaction was submitted through **Taichi** to avoid front-running. The funds reached the treasury (`0x56f34826Cc63151f74FA8f701E4f73C5EAae52AD`) and were returned to users.

### Conclusion

The key takeaway is not to assume a contract is safe because of its age or TVL: the root cause was straightforward, yet went unnoticed for over three months. iosiro recommends bug-bounty programs and external audits before production.

---

## 2. Immunefi — "88mph Function Initialization Bugfix Review" (rewrite)

### Summary

Whitehat **Ashiq Amien**, security researcher at **iosiro**, disclosed a critical vulnerability in 88mph's **CRV:RENWBTC, CRV:STETH and yaLINK** pools to Immunefi on **June 7**. The vulnerability was an **unprotected `init()` function** which would have let a malicious user steal **$6.5m** in tokens, mostly in crvRenWBTC. Following disclosure, 88mph paused the affected contracts, whitehacked all user funds, and returned them to their rightful owners. 88mph paid a bounty of **$42,069** to iosiro at the whitehat's request.

### Vulnerability analysis

`init()` — used to initialise the NFT contract — was missing an `onlyOwner` modifier and had no initializer modifier to prevent re-initialisation. It was unprotected and callable multiple times, by anyone. The result: anyone could take ownership of the NFT contract, with the privilege of minting pool deposit NFTs and burning any user's NFT deposit via `mint()` / `burn()`. That gave an attacker access to any user's NFTs and deposits. Addresses listed: yaLINK Pool Deposit `0xF0b7DE03134857391d8D43Ed48e20EDF21461097`, Pool `0x904F81EFF3c35877865810CCA9a63f2D9cB7D4DD`; CRV:STETH Pool Deposit `0x6a76f1c362f2C871BEB9d930c9eFd02B07841A28`, Pool `0x303CB7Ede0c3AD99CE017CDC3aBAcD65164Ff486`; CRV:RENWBTC Pool Deposit `0xa08b1215ff7Ad33fa431E35569F95F684Cd9Bf9c`, Pool `0x22E6b9A65163CE1225D1F65EF7942a979d093039`. Additionally, minting NFTs through this method could break pool functions such as internal `_deposit()` or `_fund()` temporarily or permanently.

### Vulnerability fix

88mph's contracts are not by default pausable or upgradeable. During assessment, **Duncan Townsend**, CTO of Immunefi, suggested pausing them by (1) deploying a dummy minter contract that reverts on every call and (2) setting the minter to it. That prevented front-running the whitehack and bought time to capture all funds and move them to the 88mph multisig wallet. The whitehack executed on **June 8, 9:46 pm UTC** from `0x7fdef304e2d4b464a745042f8db5abad277d3f11`. Soon after, 88mph returned all funds to their rightful owners.

88mph was deploying v3, which would deprecate the affected contracts. For public education, three ways the code itself could have been fixed: (1) use a constructor instead of `init()`; (2) add an `onlyOwner` modifier; (3) add an initializer modifier so `init()` can only be called once. The bounty program would be increased to $100,420.69 with the launch of v3.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-06-88mph_exp` reproduces the takeover on a mainnet fork at block **12,516,705**:

- The test logs the current owner of the NFT contract, calls `mphNFT.init(address(this), "0", "0")` — which succeeds because `init()` has no access control and no `initialized` flag in this version — and the log shows the owner change to the test contract.
- It then prints the owner of NFT #1 (a victim, `0xAfD5f60aA8eb4F488eAA0eF98c1C5B0645D9A0A0`), calls `burn(1)` and confirms the token query reverts, then calls `mint(address(this), 1)` and shows the NFT now owned by the attacker contract.
- Registry notes: the vulnerable contract is Solidity **v0.5.17** (optimizer 200 runs); no funds were lost in reality — the disclosure led to a whitehack, a $42,069 bounty, and full restitution.
