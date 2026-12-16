# 2022-10 — BEGO (BGeoToken): `isSigned()` is satisfied by empty `_r/_s/_v` arrays — the `ecrecover` loop never runs and `isSigners([])` returns true — so `mint()` mints 1e30 BEGO and drains the BEGO/WBNB pair's 12.04 WBNB

**Incident summary:** **BGeoToken** (symbol BGEO, branded "BEGO", `0xc342774492b54ce5F8ac662113ED702Fc1b34972`, Solidity v0.6.10 `pragma >=0.6.0 <0.8.0`, optimizer disabled) is a BEP-20 ("Binance GeoDB Coin") extended with a **multi-signer bridge-style mint**: an off-chain GeoDB backend signs `keccak256(bsc, msg.sender, txHash, amount)`, registered `signers` are on-chain (`addSigner`/`revokeSigner`, `onlyOwner`), and `mint()` should only succeed if the supplied signatures recover to registered signers and the `txHash` is unused. That authorization is enforced by the **`isSigned(...)` modifier — which is completely bypassable by passing three empty arrays `_r = [], _s = [], _v = []`**:
1. `checkSignParams([], [], [])` returns `true` because `0 == 0 == 0`;
2. the recovery loop `for (i = 0; i < _r.length; i++)` never executes — **`ecrecover` is never called**, so `_signers` stays empty;
3. `isSigners([])` loops over the empty array, finds no non-signer, and returns **`true` by default**.

With the modifier satisfied, `mint()` mints **any amount to any receiver**. On **18 October 2022** (BSC block **22,315,679**, tx `0x9f4ef3cc55b016ea6b867807a09f80d1b2e36f6cd6fccfaf0182f46060332c57`) attacker EOA `0xde01f6Ce91E4F4bdB94BB934d30647d72182320F` via contract `0x08a525104Ea2A92aBbcE8e4e61C667eED56f3B42` minted **1,000,000,000,000 BEGO (1e30 wei)** to itself, then **dumped it into the BEGO/WBNB PancakeSwap V2 pair** `0x88503F48e437a377f1aC2892cBB3a5b09949faDd`, draining essentially the entire **12.037249252714479992 WBNB** of real liquidity. **No flash loan, no capital — a single `mint()` followed by one swap.** **Loss: ~12.04 WBNB.** Bug class: **broken access control / signature-verification bypass — unauthorized `mint()` via empty signature arrays**.

| Field | Value |
|---|---|
| Date | 18 October 2022 (block **22,315,679**) |
| Chain / block | BSC |
| Vulnerable contract | `BGeoToken` (BGEO / "BEGO") `0xc342774492b54ce5F8ac662113ED702Fc1b34972` (v0.6.10, optimizer off) — `isSigned` bypassed with empty arrays |
| Victim pool | BEGO/WBNB PancakeSwap V2 pair `0x88503F48e437a377f1aC2892cBB3a5b09949faDd` |
| Attacker | EOA `0xde01f6Ce91E4F4bdB94BB934d30647d72182320F`; contract `0x08a525104Ea2A92aBbcE8e4e61C667eED56f3B42` |
| Attack tx | `0x9f4ef3cc55b016ea6b867807a09f80d1b2e36f6cd6fccfaf0182f46060332c57` |
| Loss | **~12.04 WBNB** (12.037249252714479992 WBNB) — via 1e30 BEGO minted |
| Bug class | Broken access control / signature-verification bypass — `mint()` via empty signature arrays |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BEGO_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BEGO_exp" (rewrite)

`BGeoToken.mint()` is supposed to be a *bridge mint*: it should only succeed when a quorum of authorized off-chain **signers** has signed `keccak256(bsc, msg.sender, txHash, amount)`. Authorization is enforced by the **`isSigned(...)` modifier** — and that modifier is **completely bypassable by passing three empty arrays** `_r = [], _s = [], _v = []`:

1. `checkSignParams([], [], [])` returns `true` because `0 == 0 == 0`.
2. The recovery loop `for (i = 0; i < _r.length; i++)` never executes — **`ecrecover` is never called**, so the `_signers` array stays empty.
3. `isSigners([])` loops `for (i = 0; i < _signers.length; i++)` over an **empty** array, finds no non-signer, and returns **`true` by default**.

With the modifier satisfied, `mint()` mints **any amount to any receiver**. The attacker minted **1,000,000,000,000 BEGO** (1e30 wei) to itself, then dumped it into the BEGO/WBNB pair on PancakeSwap, draining essentially the entire **12.04 WBNB** of real liquidity — no flash loan, no capital: a single `mint()` followed by one swap.

**Background.** `BGeoToken` is a standard BEP20 extended with a multi-signer bridge-style mint: the off-chain GeoDB backend authorizes a deposit on another chain and produces ECDSA signatures over the mint parameters; trusted `signers` are registered on-chain (`addSigner`/`revokeSigner`, both `onlyOwner`); `mint()` should only succeed if the signatures recover to registered signers and the `txHash` has not been used before (`txHashes` replay protection). The whole security of the token supply rests on `isSigned` actually verifying signatures — it does not.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-BEGO_exp` forks BSC at block **22,315,679**:

- PoC: call `mint(receiver, amount, [], [], [])` on `BGeoToken` `0xc342…4972` → **1e30 BEGO minted**; swap it through the BEGO/WBNB pair `0x8850…faDd` → **12.037249252714479992 WBNB** out (tx `0x9f4ef3cc…2c57`).
- Registry notes: victim on-chain Solidity v0.6.10 optimizer off, PoC harness 0.8.34; bug class "broken access control / signature-verification bypass — unauthorized `mint()` via empty signature arrays".
