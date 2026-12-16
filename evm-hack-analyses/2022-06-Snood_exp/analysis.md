# 2022-06 — Schnoodle (SNOOD): `_getStandardAmount` integer-divides by a huge `_getReflectRate`, so `_spendAllowance` always spends 0 and anyone can `transferFrom` the Uniswap pair's whole balance

**Incident summary:** **Schnoodle (SNOOD)** is a **reflection / ERC-777** token on Ethereum: `SchnoodleV9` (`0xD45740aB9ec920bEdBD9BAb2E863519E59731941`, `TransparentUpgradeableProxy` → implementation `0xEaC2a259f3ebb8fD1097aeccAA62e73b6E43d5Bf`, Solidity v0.8.15, optimizer 200 runs) overrides `_spendAllowance` to convert the reflected amount into a standard amount via **`_getStandardAmount(uint256 reflectedAmount) = reflectedAmount == 0 ? 0 : reflectedAmount / _getReflectRate()`** — **integer division**. `_getReflectRate()` is `super.totalSupply() / totalSupply()` where the ERC-777 upgradeable's reflected supply is **enormously larger** than the SchnoodleV9 accounting supply, so the reflect rate is a huge integer: for any amount below that rate, `_getStandardAmount(amount)` **rounds down to 0**. `_spendAllowance` therefore checks a **0 allowance**, which always passes — so **anyone can call `transferFrom` on any holder's balance, including the SNOOD/WETH Uniswap V2 pair `0x0F6b0960d2569f505126341085ED7f0342b67DAe`**. On **18 June 2022** (07:05:24 UTC, block **14,983,660**) the attacker:
1. called `transferFrom(pair, attackContract, 32.3 billion SNOOD)` — moving the pair's **entire SNOOD balance** (32,308,960,759,206,669,952,686,933,217 raw) to the attack contract with **zero allowance**;
2. called **`sync()`** so the pair repriced against the now-tiny SNOOD reserve;
3. `transferFrom`-ed back `pair` tokens and **swapped** the SNOOD for the **entire 104.047 WETH reserve** — `104,047,009,087,796,436,864` wei, sent to EOA `0x180ea08644b123D8A3f0ECcf2a3b45A582075538`.

Loss: the full **~104 ETH** liquidity of the pair. The registry PoC (`2022-06-Snood_exp`) forks mainnet at block **14,983,660** and drains exactly that WETH. Compilers: implementation `SchnoodleV9` Solidity v0.8.15 (optimizer 200 runs); proxy v0.8.2 (200 runs); `UniswapV2Pair` v0.5.16 (999999 runs). Contract source: `sources/SchnoodleV9_EaC2a2/SchnoodleV9Base.sol`, `ERC777Upgradeable.sol`. The case became a canonical "reflection-token allowance truncation" bug class and is widely used as a CTF walkthrough ("schnoodle walkthrough — challenge 2").

| Field | Value |
|---|---|
| Date | 18 June 2022, 07:05:24 UTC (fork block **14,983,660**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SchnoodleV9` implementation `0xEaC2a259f3ebb8fD1097aeccAA62e73b6E43d5Bf` behind proxy `0xD45740aB9ec920bEdBD9BAb2E863519E59731941` (Solidity v0.8.15, optimizer 200 runs) — `_spendAllowance` → `_getStandardAmount` → `_getReflectRate` |
| Victim pool | SNOOD/WETH Uniswap V2 pair `0x0F6b0960d2569f505126341085ED7f0342b67DAe` |
| Attacker | EOA `0x180ea08644b123D8A3f0ECcf2a3b45A582075538`; PoC contract `ContractTest` |
| Attack tx | Ethereum mainnet block **14,983,660** (Jun 18, 2022; block timestamp `1655535877`) |
| Loss | **~104.047 WETH** (`104,047,009,087,796,436,864` wei) — the entire WETH reserve of the pair |
| Bug class | Broken/non-standard ERC20 `transferFrom` — reflection-truncation lets `transferFrom` move the pair's entire balance with zero allowance, after which `sync()` + `swap()` extracts all WETH |

## Sources (analysis articles)

1. **vishvesh-rao / Stryd3r** — *Detailed Postmortem of Uniswap v2-Schnoodle Exploit*, 20 August 2022 — <https://vishvesh-rao.github.io/posts/Detailed-Postmortem-of-Uniswap-v2-Schnoodle-exploit/>
2. **unhackedctf** — *Schnoodle walkthrough (challenge 2)*, 10 September 2022 — <https://unhackedctf.substack.com/p/schnoodle-walkthrough-challenge-2>
3. **Ethereum Stack Exchange** — *Attack on ERC-777 smart contract and UniswapV2Pair resulting in 104 ETH liquidity drain*, 20 June 2022 — <https://ethereum.stackexchange.com/questions/130472/attack-on-erc-777-smart-contract-and-uniswapv2pair-resulting-in-104-eth-liquidit>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Stryd3r — "Detailed Postmortem of Uniswap v2-Schnoodle Exploit" (rewrite)

On **Jun-18-2022 (07:05:24 AM +UTC)**, an ERC-777 smart contract (**Schnoodle**, symbol SNOOD) was exploited, which resulted in the loss of the entire liquidity contained in the UniswapV2Pair token, amounting to around **104 ETH**. This attack was performed through an attacker contract that executed a series of interactions with the liquidity token and the above-mentioned smart contract during its creation. The vulnerability lies in the second transaction, i.e. the **`transferFrom()`** function.

The issue originates from a function that `transferFrom()` calls:
- `transferFrom()` in `ERC777Upgradeable.sol:284` calls →
- `_spendAllowance()` in `SchnoodleV9Base.sol:57` calls →
- `_getStandardAmount()` in `SchnoodleV9Base.sol:92` calls →
- `_getReflectRate()` in `SchnoodleV9Base.sol:97`.

```solidity
function _getStandardAmount(uint256 reflectedAmount) internal view returns (uint256) {
    // Condition prevents a divide-by-zero error when the total supply is zero
    return reflectedAmount == 0 ? 0 : reflectedAmount / _getReflectRate();
}
```

`reflectedAmount` is divided by the return value of `_getReflectRate()`, and this is **integer division** — hence, if `_getReflectRate()` returns a large enough value such that the numerator is smaller, it results in a **0 value**, and this in turn results in **zero allowance being spent on any call to `transferFrom()`**, effectively allowing anyone calling `transferFrom` to spend as much money as they want. The value of the numerator `ERC777Upgradeable._totalSupply` is just **too high compared to the `_totalSupply` variable in the SchnoodleV9Base contract**. This results in a large value for the `reflectedTotalSupply` variable, which is in turn returned by `_getReflectRate()` — the denominator part in the division mentioned above — thereby resulting in the 0 value on integer division.

---

## 2. unhackedctf — "Schnoodle walkthrough" (rewrite)

In `ERC777Upgradeable` we find a pretty typical `transferFrom` function; this function uses the `_spendAllowance` function to validate that the caller has sufficient allowance to make the transaction. In this typical architecture `_spendAllowance` is called with `amount` as the final parameter — but **Schnoodle uses a reflective algorithm** for tokens, so to override this behavior it **overrides the `_spendAllowance` function and replaces `amount` with `_getStandardAmount(amount)`**. `_getStandardAmount()` takes an amount and returns that number **divided by `_getReflectRate()`**; and `_getReflectRate()` returns `super.totalSupply() / totalSupply()`. This error means that `super.totalSupply()` is very high, which trickles through our calculation:
- if `super.totalSupply()` is huge, then `_getReflectRate()` will be huge;
- if `_getReflectRate()` is huge, then `_getStandardAmount()` will equal **0 for any input amount lower than `_getReflectRate()`**.

Uh oh. This means that any call to `_spendAllowance` for an amount less than the enormous `_getReflectRate()` value will replace the amount with **0**, when it checks the allowance — and then continue on with the transfer for the original amount. Bad news. Once we find this vulnerability, the exploit becomes easy: we're able to transfer any SNOOD tokens we want using the `transferFrom` function.

But we don't just want the SNOOD — we want ETH. First, we **empty all the SNOOD (except 1 token) from the Uniswap pool**. Then we call **`uniswap.sync()`** to have Uniswap reprice the pair of assets based on the pair balances; since there is only 1 SNOOD token, it's valued extremely highly in ETH terms. Finally, we **swap all the SNOOD we stole for ETH** (saving 1 SNOOD, because of a quirk in how `uniswap.swap()` is implemented), **emptying the ETH from the pool**.

---

## 3. Ethereum Stack Exchange — answer (rewrite)

The attacker contract made the following calls in one transaction:
1. `UniswapV2Pair.sync`;
2. `Schnoodle.transferFrom(holder, recipient, amount)` — holder `0xf6b0960d2569f505126341085ed7f0342b67dae` (the liquidity pair), recipient `0x273521f6582076a5fc54da9af9bfca5435ffe9ec` (attacker contract), amount `32308960759206669952686933217` = **32.3 billion SNOOD**;
3. `Schnoodle.balanceOf(account)` — the transferFrom moved all SNOOD from the liquidity token to the attacker contract;
4. a transfer to move SNOOD from the message sender to the liquidity token;
5. `swap` to swap SNOOD for **104 ETH** to the message sender.

At no point does the message sender receive any SNOOD, yet it is able to transfer SNOOD to the liquidity token. The reflected amount isn't converted back to a token amount — it's simply set to zero because `_getReflectRate` returns a large value. As a result, **even though the UniswapV2 trading pair has no allowance set, the attacker can `transferFrom` the total balance of the pair to their attack contract**. Subsequently the attacker calls `sync` to force the pair to take up its new, vastly-decreased balance as the reserve. After that it's a simple matter of swapping the stolen SNOOD tokens for the WETH left in the pair.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-06-Snood_exp` forks Ethereum at block **14,983,660**:

- `transferFrom(pair, attacker, 32,308,960,759,206,669,952,686,933,217)` moves the pair's whole SNOOD balance (the allowance check reads `0` because `_getStandardAmount` truncates by the huge `_getReflectRate`), then **`sync()`** and a **`swap()`** take the pair's **104,047,009,087,796,436,864 wei WETH (~104.047 ETH)** out to `0x180ea08644b123D8A3f0ECcf2a3b45A582075538`.
- Registry notes: implementation `SchnoodleV9` Solidity v0.8.15 (optimizer 200 runs); proxy v0.8.2 (200); `UniswapV2Pair` v0.5.16 (999999 runs); block timestamp `1655535877` = 18 Jun 2022.
