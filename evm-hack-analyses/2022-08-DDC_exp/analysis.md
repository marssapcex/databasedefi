# 2022-08 — DDC (BananaSwapToken): permissionless `handleDeductFee` takes `from` and `feeAmount` unchecked, so the attacker burns the pair's whole DDC balance, `sync()`s, and sells 23 DDC for 104,625 USDT

**Incident summary:** **DDC** is the token of **BananaSwap** (BSC): `BananaSwapToken` at `0x443195AA3a4357242a7427Fc8ce5f20c1E71fcB1` (Solidity v0.8.4, optimizer on, 9,999 runs), traded in the **DDC/USDT PancakeSwap pair** `0x4EFdcabA42cC31cF5198ec99BDC025aff1e32Bb0` (USDT `0x55d398326f99059fF775485246999027B3197955`), with a custom BananaSwap router `0x22Dc25866BB53c52BAfA6cB80570FC83FC7dd125`. The token exposes an **`external`** function **`handleDeductFee(ActionType actionType, uint256 feeAmount, address from, address user)`** that merely forwards its completely **caller-controlled arguments** to `distributeFee`, which immediately does **`_balances[from] = _balances[from].sub(feeAmount);`** — **no access control, no validation of `feeAmount` or the `from` address**:

```solidity
function handleDeductFee(ActionType actionType, uint256 feeAmount, address from, address user) external override {
    distributeFee(actionType, feeAmount, from, user);
}
function distributeFee(ActionType actionType, uint feeAmount, address from, address user) internal {
    _balances[from] = _balances[from].sub(feeAmount);
    ...
}
```

On **28 August 2022** (block **20,840,079**, block timestamp 15:11:05 UTC) an attacker:
1. **swapped 1.3 USDT for 26 DDC** to get a starting balance;
2. read the pool's DDC amount with `balanceOf`, then called **`handleDeductFee(actionType, feeAmount ≈ balanceOf(pair) − dust, from = pair, user = …)`**, which **deducted nearly all the DDC from the pair's balance** — leaving the pair with **0.0003 DDC**;
3. called **`sync()`** to update the pair's cached reserves to the near-zero DDC balance (the `k` value refreshed);
4. with the DDC price in the pair now astronomical, **swapped just 23 DDC for 104,600 USDT** — netting **~$104,625** (ImmuneBytes; QuillAudits/SlowMist list `~$104,600`/`110,105 BUSD` variants in the write-ups; the registry PoC drains **104,625.38 USDT** spending only 0.1 WBNB).

The registry's bug class: **"missing access control on a balance-mutating function → broken AMM `x·y=k` invariant via an un-compensated reserve burn"**. The hack tx: `0x57c8d3c3…` (on-chain, per SlowMist Hacked; a detailed write-up cites `0xd08cfb22d14bc4f2808970b5ce2557124ae3d7dc9fda756647a3427b8275f054`). The exploit is a textbook "external function with fully controllable arguments passed straight into an internal balance deduction".

| Field | Value |
|---|---|
| Date | 28 August 2022 (block **20,840,079**, 15:11:05 UTC) |
| Chain / block | BSC |
| Vulnerable contract | `BananaSwapToken` ("DDC") `0x443195AA3a4357242a7427Fc8ce5f20c1E71fcB1` (Solidity v0.8.4, optimizer 1, 9999 runs) — `handleDeductFee()` / `distributeFee()` |
| Victim pool | DDC/USDT pair `0x4EFdcabA42cC31cF5198ec99BDC025aff1e32Bb0`; quote USDT `0x55d398326f99059fF775485246999027B3197955`; custom router `0x22Dc25866BB53c52BAfA6cB80570FC83FC7dd125` |
| Attacker | permissionless; PoC spends 0.1 WBNB as seed |
| Attack tx | `0x57c8d3c33cf8acc3…` (per SlowMist Hacked record, BSC, 2022-08-28); also cited `0xd08cfb22d14bc4f2808970b5ce2557124ae3d7dc9fda756647a3427b8275f054` |
| Loss | **~$104,625** — 104,625.38 USDT drained from the DDC/USDT pair (other write-ups ~$104,600 / 110,105 BUSD) |
| Bug class | Missing access control on a balance-mutating function → broken AMM `x·y=k` invariant via an un-compensated reserve burn |

## Sources (analysis articles)

1. **ImmuneBytes** — *DDC Token Hack – Aug 28, 2022 – Detailed Analysis* — <https://immunebytes.com/blog/ddc-token-hack-aug-28-2022-detailed-analysis/>
2. **Sayfer** — *Decentralized Exchange Vulnerabilities* (DDC case) — <https://sayfer.io/blog/decentralized-exchange-vulnerabilities/>
3. **QuillAudits** — weekly newsletter covering "DDC exploited for $104,600", 22 September 2022 — <https://quillaudits.medium.com/100x-return-georgian-coinbase-account-is-identical-to-aladdins-magic-lamp-92bfbae5573a>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. ImmuneBytes — "DDC Token Hack – Aug 28, 2022 – Detailed Analysis" (rewrite)

On **Aug 28, 2022**, **$DDC** token BSC was exploited for **$104,600** due to a smart contract vulnerability. The vulnerability stemmed from the **`handleDeductFee`** function of the DDC contract, which **lacked appropriate checks for both `feeAmount` and incoming addresses**. **Hack transaction:** `0xd08cfb22d14bc4f2808970b5ce2557124ae3d7dc9fda756647a3427b8275f054`.

- **Initial swap:** the attacker commenced the exploitation by swapping **1.3 USD in exchange for 26 $DDC**.
- **Manipulating balanceOf:** the attacker utilized the `balanceOf` function to ascertain the total amount of $DDC in the pool. Following this, the attacker proceeded to **call the `handleDeductFee` function of the DDC contract**. A vulnerability was exposed here as the `handleDeductFee` function **does not validate `feeAmount` and does not check the incoming addresses**. This made the function's parameters **manipulable by the attacker**.
- **Transferring tokens:** capitalizing on the above vulnerability, the attacker **transferred nearly all the DDC tokens that were present in the victim's pool** to the `handleDeductFee` function. Afterward, the attacker invoked the **`sync`** function with the purpose of **updating the k-value**. The culmination of the above steps resulted in the balance of DDC in the pool plummeting to a mere **0.0003 DDC**. Subsequent to the k-value update, the exchange rate of $USD to $DDC experienced a significant hike. Leveraging this skewed rate, the attacker was able to **swap just 23 $DDC to procure 104,600 USD**.

---

## 2. Sayfer — "Decentralized Exchange Vulnerabilities" (rewrite)

On **August 28th** the $DDC token exchange, **Banana Swap**, was attacked. The attacker successfully manipulated the price of the coin by breaking the internal price-calculation logic and, as a result, **swapped 23 $DDC for 110,105 $BUSD** (per the write-up's figure).

1. The attack began with a transaction of **26 $DDC** to the attacker's account.
2. A search for a victim's wallet then found one holding a large amount of the tokens.
3. **Exploitation:** calling **`handleDeductFee`** performed a **deduction of almost all the tokens from the victim's balance**.
4. To finalize the price manipulation, **`sync`** was called to update the value/price of $DDC. As a result, the DDC balance of the pool was reduced to **0.0003 DDC**, and after the price was updated, the $USD price of DDC rose significantly — the hacker used **23 DDC to swap for 104,600 USD**.

The code (quoted above) is a textbook case: "an external function with controllable arguments which calls an internal function passing the same arguments … which performs a deduction using these arguments right away. The attacker passed the victim address as the `from` parameter and the `feeAmount` was slightly less than the result of `balanceOf` of this address. That's it! Not one single validation on the incoming data."

---

## 3. QuillAudits — newsletter item (rewrite)

**DDC exploited for $104,600.** The attacker used the `handleDeductFee` function of the DDC contract after using `balanceOf` to obtain all of the $DDC in the pool. Because `handleDeductFee` does not validate the `feeAmount` and the incoming address, the function has adjustable parameters. Nearly all of the DDC tokens in the victim pool were transferred by the attacker **via the `handleDeductFee` function** before **`sync`** was used to update the k-value. After the k-value was revised, the balance of DDC in the pool was reduced to 0.0003 DDC. As a result, the price of $USD corresponding to $DDC dramatically increased, and a substantial amount of USD could be exchanged with a relatively small amount of $DDC — the hacker used **23 $DDC to exchange for 104,600 USD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-DDC_exp` forks BSC at block **20,840,079** (2022-08-28, block ts `0x630b8589` = 15:11:05 UTC):

- Seeds the attack with **0.1 WBNB**, reads `balanceOf(pair)`, calls the **permissionless `handleDeductFee(actionType, feeAmount, from=pair, user)`** on `BananaSwapToken` `0x443195AA…fCB1` to empty the DDC balance of the DDC/USDT pair `0x4EFdcabA…2Bb0`, calls **`sync()`**, then **swaps out 104,625.38 USDT**.
- Live: 1.3 USDT → 26 DDC; `handleDeductFee` leaves the pair with **0.0003 DDC**; 23 DDC → **104,600 USDT** (other write-ups: 110,105 BUSD figure); SlowMist records the incident on 2022-08-28.
- Registry notes: verified source built with Solidity v0.8.4, optimizer 1, runs 9999; bug class "missing access control on a balance-mutating function → broken AMM `x·y=k` invariant via an un-compensated reserve burn".
