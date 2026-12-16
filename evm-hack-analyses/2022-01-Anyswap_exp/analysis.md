# 2022-01 — Multichain (Anyswap V4 Router): `anySwapOutUnderlyingWithPermit` accepts an attacker-supplied `token`, and WETH's fallback makes "permit" succeed with no signature

**Incident summary:** Multichain — formerly Anyswap — is a cross-chain bridge whose Ethereum router, `AnyswapV4Router` (`0x6b7a87899490EcE95443e979cA9485CBE7E71522`), moves "anyToken" wrappers across chains. Its `anySwapOutUnderlyingWithPermit(from, token, to, amount, deadline, v, r, s, toChainID)` takes a **`token` address from the caller**, asks it for `underlying()`, calls **`permit(...)` on that underlying**, then `safeTransferFrom(underlying, from, token, amount)` and `token.depositVault(...)` / `token.burn(...)` on the same attacker-chosen contract. Two flaws compose: (1) the router **never checks that `token` is a real Multichain anyToken**, so an attacker can supply their own contract whose `underlying()` returns WETH and whose `depositVault`/`burn` do nothing; (2) **WETH has no `permit` — its fallback calls `deposit()` and returns success**, so the `permit` guard that was supposed to authorise the transfer is a no-op. The only remaining requirement is a victim who had approved the Multichain router to spend their WETH — and most users had given **unlimited allowances**. On **19 January 2022** active exploitation began (~16 h after Multichain's 18 January revoke alert; Dedaub had reported the bugs on **10 January**). Using `from = victim`, `token = attack contract`, `amount = victim's balance` and dummy ECDSA values (`v=0`, `r=s=0`) with a far-future deadline, the attacker pulled WETH from victims' wallets and left it in the attacker contract. The total at risk was **eight tokens (WETH, WBNB, MATIC, AVAX, MFI, WSPP, TLOS, IOTEX)** across thousands of addresses; by Multichain's 18 February tally: **1,889.6612 WETH + 833.4191 AVAX exploited**, of which **912.7984 WETH + 125 AVAX were rescued** by whitehats — leaving **976.8628 WETH stolen**; 4,861 of 7,962 affected addresses had revoked by then. Multichain paid Dedaub its **$1M maximum bounty for each of the two disclosures**. The registry PoC replays the exploit at block **14,037,236** against victim `0x3Ee505bA316879d246a8fD2b3d7eE63b51B44FAB`, stealing **308.6366 WETH**.

| Field | Value |
|---|---|
| Date | 10 January 2022 (reported) / 18 January (alert) / **19 January 2022** (first exploit); fork block **14,037,236** |
| Chain / block | Ethereum mainnet (+ attacks on BNB Chain, Polygon, Avalanche, Moonriver etc.) |
| Vulnerable contract | `AnyswapV4Router` — `0x6b7a87899490EcE95443e979cA9485CBE7E71522`; affected functions also in AnyswapV5/V3 wrappers of the 8 tokens (WETH, WBNB, MATIC, AVAX, MFI, WSPP, TLOS, IOTEX) |
| Underlying token | WETH `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` |
| Attacker | real attacker `0xFA2731d0BEde684993AB1109DB7ecf5bF33E8051`; PoC victim `0x3Ee505bA316879d246a8fD2b3d7eE63b51B44FAB` |
| Attack tx | `0xe50ed602bd916fc304d53c4fed236698b71691a95774ff0aeeb74b699c6227f7`; PoC steals `308_636_644_758_370_382_903` wei = **308.6366 WETH** |
| Loss | **1,889.6612 WETH + 833.4191 AVAX** exploited; **912.7984 WETH + 125 AVAX** rescued by whitehats → **976.8628 WETH stolen** (plus smaller AVAX loss); 7,962 addresses affected |
| Bug class | Missing validation of the caller-supplied `token` (arbitrary external contract) + `permit` that silently "succeeds" on WETH's fallback — drains victim allowances to the router |

## Sources (analysis articles)

1. **Multichain (previously Anyswap)** — *Multichain Contract Vulnerability Post Mortem*, 19 February 2022 — <https://medium.com/multichainorg/multichain-contract-vulnerability-post-mortem-d37bfab237c8>
2. **Coinspect** — *AnySwap Permit Attack* (Learn EVM Attacks case study) — <https://www.coinspect.com/learn-evm-attacks/cases/anyswap-permit-attack/>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own), plus source-level detail from the registry's extracted `AnyswapV4Router` code.

---

## 1. Multichain — "Multichain Contract Vulnerability Post Mortem" (rewrite)

On **January 10, 2022**, Multichain was alerted by **Dedaub** to two critical vulnerabilities — in the liquidity pool contract and the router contract — later confirmed to affect eight tokens (WETH, WBNB, MATIC, AVAX, MFI, WSPP, TLOS, IOTEX). The liquidity-pool vulnerability was fixed soon after the report by upgrading the affected tokens to new contracts. However, risk remained for users who had not yet **revoked approvals** for the affected router contracts — and users themselves had to do the revoking. Multichain published an official announcement about the vulnerability on **January 18** and urged users to act immediately.

**Status as of February 18, 24:00 UTC:** 7,962 user addresses affected; 4,861 had revoked their approvals and **3,101 had not**. A total of **1,889.6612 WETH and 833.4191 AVAX** had been exploited, of which **912.7984 WETH and 125 AVAX were rescued** by the joint efforts of Multichain and whitehats. After a month of notifying users, over 61% had revoked. Dune Analytics data showed attacks mainly happened in the first week after the exploit became public; hack transactions and amounts plunged after January 25, with only a few very low-value attacks later.

**Compensation plan.** Together with whitehats, Multichain rescued 912.7984 WETH and 125 AVAX — nearly 50% of the funds stolen — but **976.8628 WETH was still stolen**. The team proposed reimbursing 100% of user losses (including miner fees) to users who (a) revoked their approval and (b) submitted a ticket to the help desk. No losses after February 18 24:00 UTC would be reimbursed. Funds rescued after that date would be refunded minus miner fees.

**Bug bounty.** Multichain rewarded **Dedaub** with the **maximum bug bounty of $1M for each of the two vulnerability disclosures**.

**Timeline.** *Jan 10:* a war room after Dedaub's report; 1500+ supported tokens reviewed, narrowed to 6 tokens (WETH, WBNB, MATIC, AVAX, MFI, WSPP); those 6 liquidity-pool contracts fixed within 24 hours; the router contracts for those six tokens paused; monitoring and a front-end revoke portal (`app.multichain.org/#/approvals`) set up. *Jan 18:* alert published, users urged to revoke; Multichain pushed updates via Opensea, MetaMask, Polygon Bridge and other dapps. **16 hours after the alert, the first exploit happened** — Multichain and Dedaub ran whitehat bots to rescue users. *Jan 19:* on-chain alert transactions sent to affected AVAX, MATIC and WBNB addresses; Etherscan alert banners set up. *Jan 20:* after negotiation, **one hacker agreed to return 259 + 63 ETH**. *Jan 22:* **BlockSec** joined the fight with whitehat hacks. *Jan 24:* an approval-revoke API was released for dapps (SpookySwap, SushiSwap, SpiritSwap, AVAX bridge, AAVE, etc.).

---

## 2. Coinspect — "AnySwap Permit Attack" (rewrite)

**Total losses:** $960.0K+ ($1.9M+ across chains). **Date:** January 19, 2022. **Network:** Ethereum. **Category:** data validation.

**Step-by-step:** (1) craft and deploy a contract so that it passes the requirements; (2) find a victim that had `permit`ted the contract to use `WETH`; (3) call `anySwapOutUnderlyingWithPermit` with your malicious contract and the victim's address.

### Detailed description

Another attack that relies on an arbitrary **`token` parameter**. Multichain intended `token` to be an **anyToken** (Multichain was previously AnySwap), which it uses to track account balances when doing cross-chain transactions. The `anySwapOutUnderlyingWithPermit()` method takes a `token` and will call `permit` on its underlying, then transfer from the `underlying` to the `token`.

The contract **fails to take into account that WETH is special**: WETH's fallback function triggers its `deposit()` method and **returns `true`**, and WETH does not implement `permit`, so calls to `permit` on WETH simply return `true`. To make matters worse, most Multichain users had given an **unlimited token allowance** to the protocol, so when the contract uses `transferFrom` it can use an arbitrary amount.

```solidity
function anySwapOutUnderlyingWithPermit(
    address from, address token, address to,
    uint amount, uint deadline, uint8 v, bytes32 r, bytes32 s, uint toChainID
) external {
    address _underlying = AnyswapV1ERC20(token).underlying();
    IERC20(_underlying).permit(from, address(this), amount, deadline, v, r, s);
    TransferHelper.safeTransferFrom(_underlying, from, token, amount);
    AnyswapV1ERC20(token).depositVault(amount, from);
    _anySwapOut(from, token, to, amount, toChainID);
}

function _anySwapOut(address from, address token, address to, uint amount, uint toChainID) internal {
    AnyswapV1ERC20(token).burn(from, amount);
    emit LogAnySwapOut(token, from, to, amount, cID(), toChainID);
}
```

Here, the attacker deployed a contract that returned **WETH as the underlying**:

1. `permit` passes due to the reason outlined above, **even with no signature**.
2. `transferFrom` passes if the victim allowed Multichain (via the `permit`/approval the router held).
3. Then it is just a matter of finding victims.

**Possible mitigations:** implement a whitelist of allowed tokens; avoid asking users to sign unlimited allowances. (Related cases: Bond Olympus DAO, LyraDepositWrapper, Compound TUSD integration.)

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-01-Anyswap_exp` replays the exploit at Ethereum block **14,037,236**:

- The PoC's test contract itself implements `underlying() → WETH`, `depositVault(...) → 1` (no-op) and `burn(...) → true` (no-op); it calls `swapRouter.anySwapOutUnderlyingWithPermit(VICTIM, address(this), ATTACKER, stole_WETH, FUTURE_DEADLINE, 0, bytes32(0), bytes32(0), 56)` — to chain ID 56 (BSC) — with the attacker contract as `token`.
- Outcome: **308,636,644,758,370,382,903 wei WETH = 308.6366 WETH** moved from the victim `0x3Ee505bA316879d246a8fD2b3d7eE63b51B44FAB` (real attacker `0xFA2731d0BEde684993AB1109DB7ecf5bF33E8051`).
- Network-wide: 1,889.6612 WETH + 833.4191 AVAX exploited, 912.7984 WETH + 125 AVAX rescued, **976.8628 WETH stolen**; 1,889.66 WETH across the eight affected tokens (WETH, WBNB, MATIC, AVAX, MFI, WSPP, TLOS, IOTEX).
