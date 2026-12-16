# 2020-06 — Bancor Network: public `safeTransferFrom` drains any user who approved the contract

**Incident summary:** The `BancorNetwork` v0.6 contract deployed on 16 June 2020 inherited the `TokenHandler` base contract, whose ERC20 helper wrappers — `safeApprove`, `safeTransfer` and **`safeTransferFrom`** — were all declared **`public`**. `safeTransferFrom(token, from, to, value)` simply calls `execute(token, abi.encodeWithSelector(TRANSFER_FROM_FUNC_SELECTOR, from, to, value))`, i.e. it makes `BancorNetwork` call `token.transferFrom(from, to, value)`. It was intended to be invoked only internally during a conversion, when the protocol holds the user's allowance. Because it was public and had no access control, **anyone** could call `bancor.safeTransferFrom(victimToken, victim, attacker, victimBalance)` and move a victim's tokens using the allowance they had granted to Bancor. No exploit contract, flash loan or math is needed. Since Bancor's front end had users grant **infinite approvals**, every user wallet that had ever interacted with the new contract was at risk. The Bancor team and white-hats raced to sweep funds to safety; two arbitrage bots front-ran them. Roughly **$545,423** in user wallets was moved out (≈$410k rescued by Bancor/white-hat, $135k by the bots), of which a large part was later returned.

| Field | Value |
|---|---|
| Date | 18 June 2020 (v0.6 deployed 16 June 2020; vulnerability discovered around 12:00 AM GMT on 18 June) |
| Chain / block | Ethereum mainnet; registry PoC forks at block **10,307,563** |
| Vulnerable contracts | `BancorNetwork` (inherits `TokenHandler`) — `0x5f58058C0eC971492166763c8C22632B583F667f`; also `0x8dFEB86C7C962577deD19AB2050AC78654feA9F7`, `0x923cAb01E6a4639664aa64B76396Eec0ea7d3a5f` |
| Replacement contract | `0x2f9ec37d6ccfff1cab21733bdadede11c823ccb0` |
| Victim (registry PoC) | EOA `0xfd0B4DAa7bA535741E6B5Ba28Cba24F9a816E67E` holding 905,987.98 XBP |
| Token drained (registry PoC) | `XBPToken` (XBP) — `0x28dee01D53FED0Edf5f6E310BF8Ef9311513Ae40` |
| Example attack tx | `0x4643b63dcbfc385b8ab8c86cbc46da18c2e43d277de3e5bc3b4516d3c0fdeb9f` |
| Loss | ≈$545,423 drained from user wallets in total (Bancor team/white-hat ≈$409,656–$410,194; front-running bots $135,229); ≈$455,349 migrated to a safe wallet by the team's white-hat operation |
| Bug class | Access control — a `public` token-transfer helper with no caller restriction |

## Sources (analysis articles)

1. **Bancor (Yudi Levi)** — *Bancor's response to today's smart contract vulnerability*, 18 June 2020 — <https://blog.bancor.network/bancors-response-to-today-s-smart-contract-vulnerability-dc888c589fe4> (canonical Medium URL used: <https://medium.com/@yudilevi/bancors-response-to-today-s-smart-contract-vulnerability-dc888c589fe4>)
2. **1inch Network** — *Bancor Network Hack 2020*, 18 June 2020 — <https://medium.com/1inch-network/bancor-network-hack-2020-3c71444fd59d>
3. **Chengdu LianAn (成都链安)** — *Bancor Network 漏洞事件分析*, 28 June 2020 — <https://learnblockchain.cn/article/1182>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text. An addendum summarises Zengo's follow-up post (22 June 2020).

---

## 1. Bancor — "Bancor's response to today's smart contract vulnerability" (rewrite)

Around 12:00 AM GMT last night, Bancor discovered a security vulnerability in the new **BancorNetwork v0.6** contract pushed two days earlier, on 16 June 2020.

Users who traded with Bancor between 16–18 June should revoke any approvals on Bancor contracts. Bancor added a revoke transaction to any conversion created on bancor.network so users can automatically eliminate the risk: executing a small conversion (any token) on bancor.network with MetaMask or the Bancor wallet prompts the relevant revoke transactions. Users can also revoke manually:

1. go to `https://approved.zone/` or `https://revoke.cash/`,
2. connect the wallet,
3. search for the affected Bancor contract addresses to see if any have approvals,
4. if they do, revoke approvals for the affected contracts:
   - `0x8dFEB86C7C962577deD19AB2050AC78654feA9F7`
   - `0x5f58058C0eC971492166763c8C22632B583F667f`
   - `0x923cAb01E6a4639664aa64B76396Eec0ea7d3a5f`

Bancor said it was actively monitoring all affected wallets to keep user funds safe until each wallet revoked the relevant approvals. Affected users were asked to open a support ticket at support.bancor.network with their wallet address; after verifying the affected token amounts, Bancor would transfer the exact amounts to the user's wallet.

### Technical details

The v0.6 contracts **mistakenly made a `safeTransferFrom` function in the BancorNetwork contract public**. Exchange smart contracts like Bancor's use allowance to interact with user wallets — a common practice used by most dapps — but in this case a private function that should have been restricted to the contract alone was made public. This essentially allowed anyone to transfer tokens which were approved only for the contract to transfer.

After learning of the vulnerability and with funds at risk, the team initiated a white-hat attack using that same vulnerability to migrate **$455,349** of funds at risk to a safe wallet. A new network contract was then pushed to ensure such an error does not recur. In addition, **infinite approval was removed from bancor.network** in favour of the exact amount required for conversions. Trading within the system returned to normal.

Alongside the white-hat activity, two additional arbitrage bots detected the incoming transactions and front-ran them, making profits of **$135,229**. Bancor has been in contact with the owners of these bots and is working with them to return the amounts to the rightful owners in exchange for a bug bounty. The post thanks the 1inch team for going "above and beyond" (a bug bounty is being awarded), notes that the code pushed in v0.6 was carefully audited ("mistakes happen"), and states that the upcoming Bancor V2 upgrades are undergoing multiple security audits, including audits by Consensys Diligence.

---

## 2. 1inch Network — "Bancor Network Hack 2020" (rewrite)

A critical bug in three recently deployed versions of the Bancor Network smart contract led to a loss of user funds.

Because of the bug, all Bancor Network users who did a direct swap of their ERC20 assets shortly after the deployment of the smart contracts made infinite approvals of their tokens to one of these smart contracts — and the smart contracts had a [public method](https://github.com/bancorprotocol/contracts-solidity/blob/d4b1dc7b2e4d46a555b48ad34fd0fe235abad7b4/solidity/contracts/utility/TokenHandler.sol#L45-L47) that allowed anyone to use these approvals to steal user funds.

It remained unsafe for users to hold tokens in their wallets until they cancelled their infinite approvals. Users were advised to use `https://approved.zone/` to see all ERC20 approvals to the vulnerable Bancor contracts.

### Rescue attempts

Apparently the Bancor team or some white-hats discovered the issue before anyone could begin draining user wallets, and made attempts to rescue funds by withdrawing them from user wallets. Subsequently two automatic front-runners joined in, also withdrawing funds from user wallets. 1inch states it discovered the contact information of all the front-runners and believed they would potentially agree to return the stolen funds, since their automated software cannot distinguish an arbitrage opportunity from hacking.

Using Dune Analytics to analyse all the contract calls, 1inch identified:

**Vulnerable smart contracts**

- `0x8dfeb86c7c962577ded19ab2050ac78654fea9f7`
- `0x5f58058C0eC971492166763c8C22632B583F667f`
- `0x923cab01e6a4639664aa64b76396eec0ea7d3a5f`

**Bancor team wallets used to withdraw user funds**

- `0xc8021b971e69e60c5deede19528b33dcd52cdbd8`
- `0x14fa61fd261ab950b9ce07685180a9555ab5d665`

**Front-runner wallets used to withdraw funds**

- `0x052ede4c2a04670be329db369c4563283391a3ea`
- `0x1ad1099487b11879e6116ca1ceee486d1efa7b00`
- `0x854b21385544c44121f912aedf4419335004f8ec`

### How it worked

On 18 June at 03:06 am UTC the **Bancor team** began to exploit the breach, producing batched transactions with temporary smart contracts (e.g. tx `0xdba03739b4a29594fd3c89881caffa1862ce4bd630ed5f849b9f22707332e59e`). They conducted **62 transactions**, withdrawing a total of **$409,656**.

An **automatic front-runner** registered with the email address `arden43y@gmail.com` joined in almost immediately and successfully front-ran the Bancor team's transactions (e.g. tx `0x29142513a7926a326ee726f167cb611a8c2f579255dd9d0d8fc598a369836347`). A total of **16 withdrawal transactions** were conducted, for **$131,889.34**.

At 03:09 am UTC **another front-runner**, associated with the email address `0x9799b475dec92bd99bbdd943013325c36157f383@riseup.net`, joined and conducted four successful transactions grabbing **$3,340** in total:

- `0x03dbfdc1c043afbc24537bb12a9ead5779b242da26e9acdf00e7cc967e3b9d81` — $820
- `0xc07cfb0ad175bdb0c23b53e4fe8c8a61924d45760d0214c976dd84c656d7774b` — $390
- `0xf17e0025cfa680a1bd3e5c41ef44bf8d716724e0b626ba658b111451bf0e0815` — $630
- `0xe1c94a9af2d5685a1bee89b40d3e7f8e047b9d6a6ef8fc1075e956afd793ef45` — $1500

The Bancor team continued to withdraw user funds with both front-runners almost every minute until 06:56 am UTC. At 05:54 am UTC another Bancor team wallet joined: `0x14fa61fd261ab950b9ce07685180a9555ab5d665`.

1inch's totals: the Bancor team spent **3.94 ETH** to rescue **$410,194** of user funds, and the automatic front-runners spent **1.92 ETH** to grab **$135,229** of user funds. User wallets were drained for **$545,423** in total. 1inch calls for multiple security audits and suggests hiring white-hats for red-team penetration tests, and hopes the front-runners will return the withdrawn funds to Bancor to reimburse users.

---

## 3. Chengdu LianAn — "Bancor Network vulnerability incident analysis" (rewrite)

### Incident summary

On 18 June 2020 (all times UTC in the article) the BancorNetwork smart contract on Ethereum was found to have a serious vulnerability. The vulnerability was first discovered by the BancorNetwork team and white-hats, who immediately moved the funds at risk — involving more than $500,000 (50万+ USD).

Three contracts were affected:

- `0x923cab01e6a4639664aa64b76396eec0ea7d3a5f`
- `0x8dfeb86c7c962577ded19ab2050ac78654fea9f7`
- `0x5f58058c0ec971492166763c8c22632b583f667f`

At 2020-06-18 03:06:48 the BancorNetwork team used the vulnerability to move at-risk user funds; by 06:56 they had moved a total of about **$409,656**. Two addresses with public email information —

- `0x052ede4c2a04670be329db369c4563283391a3ea`
- `0x1ad1099487b11879e6116ca1ceee486d1efa7b00`

— also used the vulnerability at the same time to move user funds, transferring 131,889 and 2,346 respectively. By 2020-06-19 Etherscan had labelled the vulnerable contracts. BancorNetwork responded (see its post) and deployed a new BancorNetwork contract at `0x2f9ec37d6ccfff1cab21733bdadede11c823ccb0`.

### Principle analysis

Chengdu LianAn's on-chain analysis found the cause was that the BancorNetwork smart contract had a function `safeTransferFrom` with **public** visibility: by calling it, one could transfer out funds that a user had authorised to the BancorNetwork contract, to **any** address.

`safeTransferFrom` internally calls `execute`, whose role is to call the `transferFrom` function of the `_token` token contract named in the `safeTransferFrom` parameters, performing a proxy transfer on behalf of the caller.

An on-chain example: address `0xc802` sent a transaction calling the `safeTransferFrom` function of contract `0x5f58` (BancorNetwork), which moved `0.000000000000000003` MFG from address `0x8a39` to `0x2955` ("Bancor: WhiteHatS…"). This is how the vulnerability works: a function that should only have been callable by the contract itself was set to be callable by anyone; while BancorNetwork holds a user's allowance, anyone can call `safeTransferFrom` and, as BancorNetwork, transfer the user's funds on their behalf.

Two questions deserve deeper analysis:

1. Why did the BancorNetwork contract set `safeTransferFrom` to public?
2. BancorNetwork's main function is token conversion, not a wallet — why did users have unused allowances?

**On the first question**: tracing `safeTransferFrom` calls shows it is only called inside `handleSourceToken`, to transfer the user's tokens to the contract:

```solidity
function handleSourceToken(IERC20Token _sourceToken, IConverterAnchor _anchor, uint256 _amount) private {
    ...
    else {
        if (isNewerConverter)
            safeTransferFrom(_sourceToken, msg.sender, firstConverter, _amount);
        else
            safeTransferFrom(_sourceToken, msg.sender, this, _amount);
    }
}
```

Since it is only called from `handleSourceToken`, there was no need to make it public — BancorNetwork is a conversion contract and users do not need to call `safeTransferFrom` themselves. Comparing other functions in the contract shows they were also set to public. Chengdu LianAn infers these public visibilities were a developer oversight, and notes that the newly deployed BancorNetwork contract changed the permissions of the relevant functions (even those unrelated to the incident), which supports that inference.

**On the second question**: tracing the transfer recipients after the disclosure shows that these addresses granted allowances to BancorNetwork that often exceeded the amount needed for the swap, and did not revoke the allowance after the conversion. For example, an address starting `0x624f` approved **900000000000000 ONG** to BancorNetwork — an amount exceeding ONG's issuance, i.e. effectively approving all its ONG — and after converting, did not withdraw the unused allowance. The article suggests users may have approved everything at once for convenience, or that BancorNetwork's front end set a default approval amount. This behaviour is very risky: once a vulnerability appears in the contract, funds are easily stolen. Analysis of the new BancorNetwork contract shows the team and users seem to have recognised the risk: users' approvals to the new contract are very short-lived — a swap is followed almost immediately by revoking the remaining allowance.

### Conclusion

Chengdu LianAn characterises the flaw as a relatively simple vulnerability that is easy to spot during a code audit, but with large impact: the contract had been live only **two days** and already involved more than $500,000 (50w USD). They stress that because deployed contracts are immutable, a thorough audit before launch is essential, and remind users and operators to grant allowances cautiously, following the principle of least privilege.

---

## Addendum — Zengo, "Bancor smart contracts vulnerability: It's not over" (22 June 2020)

Oded Leiba (Zengo) wrote that Bancor had detected a critical vulnerability in its 1-day-old smart contracts putting **$590,000** of users' assets at risk. Bancor reported funds were safe; Zengo's point was that the vulnerability was still alive and could be used to hack users' *future* deposits.

- Zengo points out the flaw originates in `safeTransferFrom` (source: Bancor's GitHub `solidity/contracts/utility/TokenHandler.sol#L45`): the function's flaw is the unauthenticated call to `transferFrom`, which because it is public lets anyone call it with a destination address of their choice.
- They call the **architectural** flaw the wallet anti-pattern of approving an *infinite* amount — exactly what Zengo had warned about three months earlier in its "baDAPProve" research — and quote Bancor's own acknowledgement that infinite approvals were removed in favour of exact amounts.
- As of 24 hours after disclosure, Zengo had found **over 160 addresses** that still had a positive allowance to the buggy contracts, many of them infinite. Those addresses remain vulnerable: whenever they receive funds in the allowed tokens, a hacker can still exploit the same vulnerability to steal those assets. Bancor may monitor them to self-hack protectively, but it would be a race against attackers.
