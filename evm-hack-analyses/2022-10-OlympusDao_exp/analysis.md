# 2022-10 — OlympusDAO BondFixedExpiryTeller: `redeem()` trusts a caller-supplied "bond token" without checking it, so a fake token whose `underlying()` returns OHM drains 30,437 OHM — ~$292K (returned the same day)

**Incident summary:** On **21 October 2022** (block **15,794,363**, tx `0x3ed75df83d907412af874b7998d911fdf990704da87c2b1a8cf95ca5d21504cf`) the **BondFixedExpiryTeller** `0x007FE7c498A2Cf30971ad8f2cbC36bd14Ac51156` (Solidity v0.8.15, optimizer 100,000 runs) — a **Bond Protocol** contract used to pilot-launch OlympusDAO's OHM bonds, not a native Olympus contract — was drained of **30,437.077948152 OHM (~$292–300K)**. The bug: `redeem()` takes a caller-supplied `ERC20BondToken token_` and never verifies it was issued by the teller:

```solidity
function redeem(ERC20BondToken token_, uint256 amount_) external override nonReentrant {
    if (uint48(block.timestamp) < token_.expiry())
        revert Teller_TokenNotMatured(token_.expiry());
    token_.burn(msg.sender, amount_);
    token_.underlying().transfer(msg.sender, amount_);
}
```

(The Pool4ever repo's Chinese note: "`BondFixedExpiryTeller::redeem()` 函数对传入的 `token_` 没有校验，传入攻击者自己部署的地址，函数内的 `expiry()`/`burn()` 函数都走攻击者恶意构造的逻辑保证正常执行，而 `underlying()` 返回 OHM 地址进行 transfer()"). The attacker deployed a fake bond token whose `expiry()` returns a past timestamp, `burn()` is a no-op, and **`underlying()` returns the OHM token address**, then called `redeem(fakeToken, 30437e18)` — the teller transferred its OHM bond collateral to the attacker.

PeckShield: one of the contract's functions did not properly validate inputs. OlympusDAO in Discord: "the attacker was able to withdraw roughly 30K OHM ($300K)" and that the remaining ~$217M staked was not at risk. **The attacker returned all the funds to the project hours after the theft** — the stolen OHM was sent back in two transactions at 2:29 and 2:30 p.m. UTC after negotiating a bounty. Attacker EOA `0x443cf223e209e5a2c08114a2501d8f0f9ec7d9be`, contract `0xa29e4fe451ccfa5e7def35188919ad7077a4de8f`. **Loss: ~$292K (30,437.08 OHM); fully returned.** Bug class: **missing input validation / arbitrary-callee — caller-supplied "bond token" is trusted without verifying it was issued by the teller**.

| Field | Value |
|---|---|
| Date | 21 October 2022 (block **15,794,363**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `BondFixedExpiryTeller` `0x007FE7c498A2Cf30971ad8f2cbC36bd14Ac51156` (Solidity v0.8.15, optimizer 100,000) — `redeem()` trusts `token_` |
| Victim asset | OHM `0x64aa3364F17a4D01c6f1751Fd97C2BD3D7e7f1D5` held by the teller as bond collateral |
| Attacker | EOA `0x443cf223e209e5a2c08114a2501d8f0f9ec7d9be`; contract `0xa29e4fe451ccfa5e7def35188919ad7077a4de8f` |
| Attack tx | `0x3ed75df83d907412af874b7998d911fdf990704da87c2b1a8cf95ca5d21504cf` |
| Loss | **~$292K** — 30,437.077948152 OHM (returned the same day) |
| Bug class | Missing input validation / arbitrary-callee — caller-supplied bond token trusted without issuer verification |

## Sources (analysis articles)

1. **Tokenist** — *Hacker Steals $300K from OlympusDAO Despite $3.3M Bug Bounty* — <https://tokenist.com/hacker-steals-300k-from-olympusdao-despite-3-3m-bug-bounty/>
2. **Crypto Briefing** — *OlympusDAO Hacker Returns $300K Hours After Attack* — <https://cryptobriefing.com/olympusdao-hacker-returns-300k-hours-after-attack/>
3. **Poor4ever / DeFiHackLabs** — *OlympusDAO-exp.sol* (exploit reproduction) — <https://github.com/Poor4ever/Some-defivuln-exp>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Tokenist — "Hacker Steals $300K from OlympusDAO" (rewrite)

DeFi reserve-currency protocol OlympusDAO lost roughly **$300,000** after a hacker attacked a smart contract on Ethereum, security firm PeckShield reported Friday. A hacker siphoned **30,437 OHM (~$300,000)** from an Ethereum contract belonging to the DeFi protocol written by **Bond Protocol**. The hacker drained the funds because the affected contract could not validate the perpetrator's fund-transfer request; the contract, named **`BondFixedExpiryTeller`**, was meant for opening bonds denominated in OHM but **was missing a validation input in the `redeem()` function**, paving the way for input-value exploitation. OlympusDAO in Discord: "This morning, an exploit occurred through which the attacker was able to withdraw roughly 30K OHM ($300K) from the OHM bond contract" — the remaining **$217 million** staked was not at risk, and users affected would be compensated. OlympusDAO's bug bounty max was $3,333,333 at the time.

---

## 2. Crypto Briefing — "OlympusDAO Hacker Returns $300K Hours After Attack" (rewrite)

The attacker responsible for the theft **returned all the funds** to the project after negotiating a deal: the stolen OHM was returned in two Ethereum transactions at **2:29 p.m. UTC and 2:30 p.m. UTC**, hours after the funds were stolen at 5:22 a.m. UTC. The original theft saw the attacker drain **30,437 OHM (~$300,000)**; per PeckShield, one of the contract's functions did not properly validate inputs, allowing false values to transfer funds. The affected contract was not a native OlympusDAO contract — it was a **Bond Protocol** smart contract used to pilot-launch OHM bonds. OHM traded at ~$9.94 at the time.

---

## 3. Poor4ever / DeFiHackLabs — "OlympusDAO-exp.sol" (rewrite)

`BondFixedExpiryTeller::redeem()` performs **no validation on the passed `token_`**: pass an address the attacker itself deployed; the `expiry()`/`burn()` calls inside the function hit attacker-crafted logic that lets execution proceed, while **`underlying()` returns the OHM address** and the teller `transfer()`s OHM to the caller.

```solidity
function redeem(ERC20BondToken token_, uint256 amount_) external override nonReentrant {
    if (uint48(block.timestamp) < token_.expiry())
        revert Teller_TokenNotMatured(token_.expiry());
    token_.burn(msg.sender, amount_);
    token_.underlying().transfer(msg.sender, amount_);
}
```

Profit: **~30,437 OHM**. Attack tx: `0x3ed75df83d907412af874b7998d911fdf990704da87c2b1a8cf95ca5d21504cf` (related: Supremacy and PeckShield tweets of 21 Oct 2022).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-OlympusDao_exp` forks Ethereum at block **15,794,363**:

- PoC deploys a fake bond token (`expiry()` in the past, no-op `burn()`, `underlying()` → OHM `0x64aa…f1D5`) and calls **`redeem()`** on `0x007FE7c4…1156`: the teller transfers **30,437.077948152 OHM (~$292K)** to the attacker (tx `0x3ed75df8…04cf`).
- Live: fully returned hours later; OlympusDAO's ~$217M staked was unaffected.
- Registry notes: Solidity v0.8.15, optimizer 100,000 runs; bug class "missing input validation / arbitrary-callee — caller-supplied 'bond token' is trusted without verifying it was issued by the teller".
