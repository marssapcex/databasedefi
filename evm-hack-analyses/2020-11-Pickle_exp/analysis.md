# 2020-11 — Pickle Finance "Evil Jar": arbitrary `delegatecall` through `CurveProxyLogic` drains 19.76M DAI from the pDAI strategy

**Incident summary:** Pickle Finance's `ControllerV4.swapExactJarForJar()` lets a caller supply `_targets[]`/`_data[]` pairs that the Controller executes with `delegatecall` via `_execute()`. The only check is that each target is an **approved jar converter**. The approved `CurveProxyLogic` has an `add_liquidity(curve, curveFunctionSig, curvePoolSize, curveUnderlyingIndex, underlying)` whose final action is `(bool success, ) = curve.call(callData)` — with the `curve` address, the 4-byte `curveFunctionSig`, and the `underlying` address all fully attacker-controlled. Because `add_liquidity` runs in the Controller's context (`delegatecall`), that `curve.call(...)` is executed **as the Controller**, so the attacker turned an approved helper into a universal proxy: the Controller will call any function on any contract. Combining that with (a) the Controller not validating the jar addresses passed to `swapExactJarForJar` — so an attacker-deployed "Evil Jar" can be passed as `_fromJar`/`_toJar` — and (b) `Strategy.withdraw(IERC20)` treating any token other than `want` (DAI) as "dust" (so the pDAI strategy's cDAI counted as withdrawable dust), the attacker called `StrategyCmpdDaiV2.withdraw(cDAI)`, pulled **950,818,864.82 cDAI** (≈19.76M DAI) into the Controller, and then had the Evil Jar's `deposit()` transfer it to themselves. The attacker drained ~**19.76 million DAI** from the pDAI jar.

| Field | Value |
|---|---|
| Date | 21 November 2020, 18:37:24 UTC |
| Chain / block | Ethereum mainnet; registry PoC forks at block **11,303,122** |
| Vulnerable contract | `ControllerV4` — `0x6847259b2B3A4c17e7c43C54409810aF48bA5210` |
| Attack primitive | Approved jar converter `CurveProxyLogic` (with `add_liquidity`) — `0x6186E99D9CFb05E1Fdf1b442178806E81da21dD8` |
| Victims | `pDAI` PickleJar — `0x6949Bb624E8e8A90F87cD2058139fcd77D2F3F87`; `StrategyCmpdDaiV2` — `0xCd892a97951d46615484359355e3Ed88131f829D` |
| Attacker EOA | `0xbac8a476b95ec741e56561a66231f92bc88bb3a8` |
| Attacker contract | `0x2b0b02ce19c322b4dd55a3949b4fb6e9377f7913` |
| Attack tx | `0xe72d4e7ba9b5af0cf2a8cfb1e30fd9f388df0ab3da79790be842bfbed11087b0` |
| Loss | ≈**$19.7M**; 19,759,355 DAI drained from the pDAI Jar; registry PoC reproduces **950,937,441.79 cDAI** (`95,093,744,179,286,791` raw, 8-dec) pulled from `StrategyCmpdDaiV2` |
| Bug class | Arbitrary-call via attacker-controlled `delegatecall` (confused deputy) → access-control bypass; plus unvalidated jar inputs and mis-classified "dust" |

## Sources (analysis articles)

1. **banteg, emilianobonassi, lehnberg, samczsun, vasa-develop, bneiluj** — *Evil Jar Technical Post-mortem* (GitHub) — <https://github.com/banteg/evil-jar>
2. **PeckShield** — *Pickle Incident: Root Cause Analysis*, 22 November 2020 — <https://peckshield.medium.com/pickle-incident-root-cause-analysis-5d73496ebc9f>
3. **Halborn (Rob Behnke)** — *Explained: The DeFi Protocol Pickle Finance Hack (Nov 2020)*, 10 December 2020 — <https://www.halborn.com/blog/post/explained-the-defi-protocol-pickle-finance-hack-nov-2020>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. banteg et al. — "Evil Jar Technical Post-mortem" (rewrite)

### Summary

- On Saturday, 21 November 2020, an attacker drained **19 million DAI** from pickle.finance's pDAI Jar.
- Taking advantage of multiple flaws in the system — including issues with the Jar swap and jar-convert logic — the attacker crafted a sophisticated exploit.
- Dubbed **"Evil Jar"**, the attack has been reverse-engineered and the details are shared in the post.

### Background

Pickle Jars are forked versions of Yearn Vaults v1 with modifications. The Jars are controlled by a Controller contract; its latest version enables direct swaps between Jars. It was this added swap functionality that was leveraged, together with multiple design flaws, to execute the attack.

### Details of the vulnerability

Pickle ControllerV4's `swapExactJarForJar()` function can be used to drain non-Jar tokens from Strategies or tokens that end up in the Controller:

```solidity
// Function to swap between jars
function swapExactJarForJar(
    address _fromJar, // From which Jar
    address _toJar, // To which Jar
    uint256 _fromJarAmount, // How much jar tokens to swap
    uint256 _toJarMinAmount, // How much jar tokens you'd like at a minimum
    address payable[] calldata _targets,
    bytes[] calldata _data
) external returns (uint256)
```

An attacker can craft an **EvilJar** contract with part of the exploit payload, plus a **FakeUnderlying** contract holding another part. EvilJar is passed as both `_fromJar` and `_toJar`. Since the Controller doesn't verify whether a Jar contract is legit, it is enough to implement `token`, `getRatio`, `decimals`, `transfer`, `transferFrom`, `approve`, `allowance`, `balanceOf`, `withdraw` and `deposit` to make it work as a Jar. The `deposit()` function holds the payload and transfers the tokens from the Controller to the attacker:

```python
@external
def deposit(amt: uint256):  # payload
    self.token.transferFrom(msg.sender, self.owner, amt)
```

It is called here, with `_toJar` being the EvilJar and `_toBal` being the token balance in the Controller:

```solidity
// Deposit into new Jar
uint256 _toBal = IERC20(_toJarToken).balanceOf(address(this));
IERC20(_toJarToken).safeApprove(_toJar, 0);
IERC20(_toJarToken).safeApprove(_toJar, _toBal);
IJar(_toJar).deposit(_toBal);  // call to EvilJar
```

This makes it possible to drain funds from the Controller. For that to have effect there must be funds there to drain.

A user can provide a list of arbitrary `_targets` and `_data`. Each target must be marked as `approvedJarConverter`:

```solidity
for (uint256 i = 0; i < _targets.length; i++) {
    require(_targets[i] != address(0), "!converter");
    require(approvedJarConverters[_targets[i]], "!converter");
}
```

At the time of writing there are two Jar Converters approved:

1. `UniswapV2ProxyLogic` (`0x217f9239…` per the ethtx link `0x217f9239ed23325a775cf5a951aad878bdcee3f6ffd8daf91f9d7098b2800491`)
2. `CurveProxyLogic` (`0x6186e99d9cfb05e1fdf1b442178806e81da21dd8`) — this one is vulnerable and allows code injection.

After withdrawing funds from the fabricated EvilJar, the controller **delegate calls** the provided Converters with the data provided by the attacker, which means an attacker can call the code from their contract in the context of the Controller.

`CurveProxyLogic` has the following function that can be used to inject an arbitrary call:

```solidity
function add_liquidity(
    address curve,
    bytes4 curveFunctionSig,
    uint256 curvePoolSize,
    uint256 curveUnderlyingIndex,
    address underlying
) public {
    uint256 underlyingAmount = IERC20(underlying).balanceOf(address(this));  // call to FakeUnderlying
    uint256[] memory liquidity = new uint256[](curvePoolSize);
    liquidity[curveUnderlyingIndex] = underlyingAmount;
    bytes memory callData = abi.encodePacked(
        curveFunctionSig,
        liquidity,  // our injected value
        uint256(0)
    );
    ...
    (bool success, ) = curve.call(callData);
}
```

By supplying a target address as `curve`, a function 4-byte identifier as `curveFunctionSig` and **FakeUnderlying** as `underlying`, an attacker can make the Controller call a function in the target Strategy, with the limitation that the function requires zero or one argument. FakeUnderlying needs to implement `balanceOf`, `allowance` and `approve`; the exploit payload goes in `balanceOf`, which sets the first argument of the function to be called:

```python
@view
@external
def balanceOf(src: address) -> (address):
    return self.target
```

In this case, calling `Strategy.withdraw(address)` seizes dust that is sent to the Controller. As a preventive measure, the function disallows withdrawing the `want` token (the deposit token of the Jar). So for the pDAI Jar it would not allow stealing DAI this way. However, the pDAI Jar's Strategy holds cDAI — a tokenized Compound deposit — and incorrectly considers that to be dust.

It was the combination of the above flaws that allowed the attacker to proceed with the exploit.

### Details of the exploit

The reproduction is at `github.com/banteg/evil-jar` (banteg's `EvilJar.vy`, `FakeUnderlying.vy`, `exploit.py`; samczsun's `reference/samczsun.sol`). The original exploit transaction trace is `0xe72d4e7ba9b5af0cf2a8cfb1e30fd9f388df0ab3da79790be842bfbed11087b0`.

01. Deploy two Evil Jars:
    - `0x75aa95508f019997aeee7b721180c80085abe0f9`
    - `0x02c8364546ec849e1726fb6cae5228702b111ee6`
02. Get the amount available to withdraw from StrategyCmpdDaiV2: `StrategyCmpdDaiV2.getSuppliedUnleveraged()` => `19728769153362174946836922` (≈19.7288M DAI).
03. Invoke `ControllerV4.swapExactJarForJar()` passing the Evil Jars and the amount retrieved in the previous step.
04. `ControllerV4.swapExactJarForJar()` doesn't check the Jars and calls them, withdrawing from `StrategyCmpDaiV2` using `StrategyCmpDAIV2.withdrawForSwap()` which ultimately uses `StrategyCmpDAIV2.deleverageToMin()`. This transfers **19M DAI** to pDAI. (Still within Pickle contracts; in this part of the attack the Evil Jars were used just to put the funds into pDAI.)
05. Call `pDAI.earn()` 3 times. This invokes a Compound deposit via `StrategyCmpDAIV2.deposit()`, so the contract receives cDAI. `StrategyCmpdDAIV2` now holds the equivalent of 19M in cDAI.
06. Deploy 3 more evil contracts: the first is the equivalent of FakeUnderlying in the replicated exploit, the other two are Evil Jars:
    - `0x8739c55df8ca529dce060ed43279ea2f2e122122`
    - `0xa2da08093a083c78c21aeca77d6fc89f3d545aed`
    - `0xa445e12d69e8bd60290f6935d49ff39ba31c6115`
07. Invoke `ControllerV4.swapExactJarForJar()` passing the Evil Jars, no amount, and `CurveProxyLogic` as target with crafted data allowing an injection to call the equivalent of FakeUnderlying.
08. `ControllerV4` delegate calls `CurveProxyLogic.add_liquidity()` passing `StrategyCmpDAIV2` and a crafted signature, which leads to withdrawal of cDAI and transferring it to `ControllerV4`.
09. The funds (in cDAI) are now in the Controller; it calls `EvilJar.deposit()`, which transfers the funds to the attacker's smart contract.
10. The attacker's smart contract redeems cDAI for DAI from Compound and transfers the DAI to the attacker EOA.

### Details of fix

The first part of mitigating the problem was to prevent further deposits into the PickleJar: the Pickle Finance team called `setMin(0)` on the DAI PickleJar via the governance multisig (tx `0x784a56fc30bd69e4c60bbf0ad172896244ba60b146352aa0103fd9a9e6af8b18`).

The logic that allows arbitrary code injection is in `CurveProxyLogic`, a Converter approved for use within the Controller. To revoke this Converter, this function in the Controller must be called:

```solidity
function revokeJarConverter(address _converter) public {
    require(msg.sender == governance, "!governance");
    approvedJarConverters[_converter] = false;
}
```

At the time the `governance` role was set to a 12-hour Timelock, so it was decided to set the governance multisig address as the new `governance` role so the Pickle Finance team could invoke the function without waiting for a Timelock. The transaction was queued (`0x605d50b0cd8b43f799f0fc7b4d5128ce480223cdf004bd46e5beebf39dac5dff`) and executed (`0xe3e89ac4eed9d3d5dd43dfa97cf53aa0c32d13844ccf746f00eb263e4e05345a`) by **2020-11-22 03:15 PM (UTC)**, granting the team the ability to revoke `CurveProxyLogic` by calling `revokeJarConverter()` (tx `0x718495b34b1fa33945aea2c694568f099b84198be9490386c36cd456be3539f8`).

While this removes a key piece of the exploit, the post notes there are still further issues of concern as explained in the sections above, and the team will continue to work in the coming days and weeks to fix these vulnerabilities.

### Timeline of events

- **2020-11-21 18:37 (UTC)** — an attacker drains **19,759,355 DAI** from pDAI Jar.
- **22:49** — Artem, Emiliano, Sam, Julen, Vaibhav and Pickle devs start a war room call to replicate the exploit.
- **2020-11-22 01:15** — a governance switch from Timelock to multisig is initiated, `ControllerV4.setGovernance(multisig_addr)`.
- **01:32** — the exploit is successfully replicated and narrowed down to the actually vulnerable parts.
- **02:05** — Sam publishes his version of the exploit.
- **03:58** — pDAI Jar deposits are disabled by calling `setMin(0)`.
- **11:43** — 22.6 COMP withdrawn from Strategy by `Controller.strategist` via `ControllerV4.inCaseStrategyTokenGetStuck` and `ControllerV4.inCaseTokensGetStuck`.
- **15:16** — CurveProxyLogic has been revoked.

---

## 2. PeckShield — "Pickle Incident: Root Cause Analysis" (rewrite)

### Overview

Starting at 18:37:24 UTC on 21 November 2020, Pickle Finance was attacked by exploiting two bugs in the `ControllerV4` smart contract. The hack resulted in draining all **19.76M DAI** invested under `StrategyCmpdDaiV2` management.

Pickle is a yield-generating YFI-related DeFi protocol on Ethereum on which users deposit assets and earn yields. It has two bugs in the controller logic:

1. an **input validation bug** that fails to validate whether a given jar is supported, and
2. **arbitrary code execution** that allows external (untrusted) code execution in the context of the controller.

### The Pickle hack walk-through

Analysis starts from the hack transaction `0xe72d4e7ba9b5af0cf2a8cfb1e30fd9f388df0ab3da79790be842bfbed11087b0`. The hack is initialised from a malicious contract at `0x2b0b02ce19c322b4dd55a3949b4fb6e9377f7913`.

Five steps:

- **Step 1: Query current asset balance.** The query via `StrategyCmpdDaiV2.getSuppliedUnleveraged()` returns the asset balance of **19.72M DAI**.
- **Step 2: Exploit the input validation bug to withdraw all DAI from StrategyCmpdDaiV2 to the Pickle-Jar.** The bug is present in `ControllerV4.swapExactJarForJar()` when given two fake Jars. Without validating the given Jars, this step withdraws all invested DAI back to the Pickle-Jar for next-round deployment.
- **Step 3: Call `earn()` to deploy withdrawn DAI back to StrategyCmpdDaiV2.** With the internal buffer management, the hacker calls `earn()` three times, resulting in a total of **950,818,864.82119677 cDAI** minted to StrategyCmpdDaiV2:
  - 1st `earn()` call invests **19.76M DAI** and gets **903,390,845.43581639 cDAI** minted
  - 2nd `earn()` call invests **988K DAI** and gets **45,169,542.27179081 cDAI** minted
  - 3rd `earn()` call invests **49K DAI** and gets **2,258,477.11358954 cDAI** minted
- **Step 4: Exploit arbitrary code execution to withdraw all cDAI from StrategyCmpdDaiV2 to the hacker.** This step calls `ControllerV4.swapExactJarForJar()` with a different set of crafted arguments to trigger external code execution in the context of ControllerV4. Specifically, the `_execute()` call at **line 316** is triggered to `delegatecall` the code at `CurveProxyLogic.add_liquidity()`, but with inputs: `curve = StrategyCmpdDaiV2`, `curveFunctionSig = 51cff8d9`, `curvePoolSize = 1`, `curveUnderlyingIndex = 0`, `underlying = 0x8739c55df8ca529dce060ed43279ea2f2e122122`. The first argument to `CurveProxyLogic.add_liquidity()` is typically the `curve` address; here it is misused to withdraw cDAI from StrategyCmpdDaiV2 back to ControllerV4 by calling `StrategyCmpdDaiV2.withdraw()`. Since it is a `delegatecall`, `StrategyCmpdDaiV2.withdraw()` is executed with `msg.sender == controller`. In addition, `StrategyCmpdDaiV2.withdraw()` only checks `want != _asset` in **line 142** (`want` is DAI here), which enables the bad actor to `withdraw()` cDAI. Now execution goes back to line 323 in `ControllerV4.swapExactJarForJar()`: the withdrawn cDAI is deposited into the malicious `_toJar`. Inside `_toJar.deposit()`, all **950,818,864.8211968 cDAI** are immediately transferred to the hacker address.
- **Step 5: Redeem cDAIs and walk away with all 19.759M DAIs.**

The stolen funds were held in wallet `0x2b0b02ce19c322b4dd55a3949b4fb6e9377f7913` at the time of writing.

---

## 3. Halborn (Rob Behnke) — "Explained: The DeFi Protocol Pickle Finance Hack (Nov 2020)" (rewrite)

In November 2020 Pickle Finance became the latest DeFi project to suffer a high-profile hack. Halborn breaks down what made the Pickle hack possible.

### What went wrong with Pickle

The hack was caused by several design issues within the Pickle contract. By combining these design flaws, the attacker was able to steal over 19 million cDAI.

#### Failure to verify Jars

Pickle Jars are designed to store tokens and have a particular type of token that they "want". In the course of normal business, however, these Jars can end up containing tokens different from their targets. To help with this, Pickle's Controller includes a function called `swapExactJarForJar` (as shown above) enabling token swaps between jars, helping both Jars eliminate unwanted tokens and build their supply of their target token.

The problem with this function is that it doesn't check the validity of the Jars presented to it. The attacker used this function for two stages of the attack:

**StrategyCmpDAIV2 → pDAI.** This call doesn't remove any value from Pickle's Jars. Its goal is simply to move the value from the original Jar to the pDAI jar. After this step, the attacker calls `pDAI.earn` three times, placing over 19 million cDAI within the pDAI jar, setting it up for the next stages.

**EvilJar → EvilJar.** The second call to `swapExactJarForJar` isn't intended to transfer any value at all: it uses a fake, attacker-controlled Jar as source and destination of the swap, with a swap value of zero. The goal of this second call is to set a vulnerable `CurveProxyLogic` function as one of the targets — when the swap is executed, the function is called with attacker-controlled data.

#### Injection vulnerability in CurveProxyLogic

Exploitation of the previous issue only allows an attacker to place value in the Controller contract, not to extract it. A vulnerability in a `CurveProxyLogic` function lets the attacker inject a call to Uniswap or CurveProxyLogic contracts. The vulnerability is in the `add_liquidity` function: towards the end, a call is made to `callData`, which is built from user-controlled values. This makes it possible to build a call to a function with zero or one arguments:

- Create a smart contract with a malicious version of the `balanceOf` function that returns the address of that smart contract.
- Pass this smart contract to `add_liquidity` as `underlying`.
- Set `curveFunctionSig` to the signature value of a `CurveProxyLogic` function.
- Set `curve` to the address of the pDAI Jar's Strategy contract.

The last two instructions of `add_liquidity` build and execute the desired function call — in the November 2020 hack, a call to the `withdraw` function in the pDAI Strategy that sends all "dust" within the Controller contract to the attacker's contract.

#### Mislabeling of cDAI as dust

The ability to call `withdraw` is not enough. The `withdraw` function is configured not to allow the Jar's deposit token to be extracted in this way; the only type of token that can be extracted is "dust" or trace amounts of other tokens that end up in the contract. However, the pDAI Jar's Strategy contract can hold **cDAI**, which it considers dust. The attacker sent over 19 million cDAI to this contract using `swapExactJarForJar`, then extracted it using the injected call to `withdraw`. The Controller then held the cDAI, which the attacker withdrew with a call to a malicious `deposit` function in the EvilJar.

### Safety in numbers?

After the hack was detected, the Pickle team and cybersecurity experts worked to mitigate its impacts and close the vulnerability. Since the attack Pickle announced a merger with Yearn Finance. Halborn notes that of the six projects that had merged with Yearn, three had been hacked already: Yearn Finance lost $15 million in September 2020 (unreleased project), Akropolis was hacked in November 2020 for over $2 million, and Pickle's November hack for over $19 million in cDAI. Halborn attributes DeFi security issues largely to the "test in production" mentality.

---

## Addendum — the registry's PoC figures

The registry entry `2020-11-Pickle_exp` reproduces the attack at block 11,303,122. Its trace records:

- The attacker contract `0x2b0b02ce19c322b4dd55a3949b4fb6e9377f7913` makes `delegatecall`s into the seven targets via `ControllerV4`: `withdrawAll()` (selector `0x853828b6`), `earn()` five times (selector `0xd389800f`) and `withdraw(cDAI)` (selector `0x51cff8d9`).
- Result: **950,937,441.79 cDAI** moved from `StrategyCmpdDaiV2` to the Controller (including the jar's idle 33,056.69 DAI re-supplied) — the whole cDAI position, with `getSuppliedUnleveraged()` reading ≈19,728.77M DAI before the attack.
- `ControllerV4.swapExactJarForJar()`'s final steps show the cDAI being approved to the attacker's "FakeJar" and deposited: `IJar(_toJar).deposit(_toBal)` calls the attacker contract, whose `deposit()` does `transferFrom(controller, tx.origin, amount)`.
