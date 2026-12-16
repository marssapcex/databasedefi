# 2024-03 — ALP (ApolloX, BSC): the vault's internal helper `_swap(tokenForSwap, aggregatorData)` is declared **`public` with zero access control** — it force-approves the 1inch router for the vault's whole balance of any caller-named token and blindly `call`s the router with caller calldata — craft `unoswapTo(attacker, ALP, vaultBalance)`: 8,693,190.99 ALP stolen → `ALP.redeem` → 10,610.97 USDT

**Incident summary:** `StableCoinVault` (ERC1967 proxy `0xD188492217F09D18f2B0ecE3F8948015981e961a`; impl `BasePortfolioV2`, Solidity v0.8.20, optimizer 1/200 runs) is an ERC4626-style "portfolio" vault (`UUPSUpgradeable`) holding LP positions — here ApolloX **`ALP`** (`0x9Ad45D46e2A2ca19BBB5D5a50Df319225aD60e0d`). Its internal helper **`_swap(IERC20 tokenForSwap, bytes memory aggregatorData)`** — the function the vault uses to route deposits/redeems through the 1inch aggregator — is supposed to be `internal` but in the deployed implementation is declared **`public` with zero access control** (contracts_BasePortfolioV2.sol:530-548): it `SafeERC20.forceApprove(tokenForSwap, oneInchAggregatorAddress, tokenForSwap.balanceOf(address(this)))` — **approves the router to spend the vault's entire balance of whatever token the caller names** — then `address(oneInchAggregatorAddress).call(aggregatorData)` with caller-controlled bytes. That one `public` keyword is the whole vulnerability.

Attack (BSC, block **36,727,073**, **Mar 6, 2024**, tx `0x9983ca8eaee9ee69629f74537eaf031272af75f1e5a7725911d8b06df17c67ca`; attacker EOA `0xff61Ba33Ed51322BB716EAb4137Adf985644b94d`, contract `0x0edf13f6bd033f0f267d46c6e9dff9c7190e0fa0`):
1. calls `_swap(ALP, aggregatorData)` crafting a 1inch `unoswapTo(recipient = attacker, srcToken = ALP, amount = vaultBalance, …)` order;
2. the router, now approved, pulls **all 8,693,190.99 ALP** and hands it over;
3. calls `ALP.redeem(stolenAmount, …)` — ApolloX's `burnAlp` converts the stolen ALP into **10,610.966044 USDT**;
4. depositors left with unbacked shares; net **+10,610.97 USDT (~$10.6K)**.

**Loss: ~$10,611 USDT.** Bug class: **public, unguarded internal swap function (`_swap` declared `public`) → arbitrary calldata replayed against the 1inch aggregator**.

| Field | Value |
|---|---|
| Date | Mar 6, 2024 (block **36,727,073**) |
| Chain / block | BSC |
| Vulnerable contract | `StableCoinVault` `0xD188492217F09D18f2B0ecE3F8948015981e961a` (v0.8.20) |
| Stolen asset | `ALP` `0x9Ad45D46e2A2ca19BBB5D5a50Df319225aD60e0d` (8,693,190.99) |
| Attacker | EOA `0xff61Ba33…b94d` / contract `0x0edf13f6…0fa0` |
| Attack tx | `0x9983ca8eaee9ee69629f74537eaf031272af75f1e5a7725911d8b06df17c67ca` |
| Loss | **+10,610.97 USDT** |
| Bug class | Public `_swap` with arbitrary 1inch calldata |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ALP_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ALP_exp" (rewrite)

`_swap(ALP, unoswapTo(attacker))` → 8.69M ALP → `redeem` → **+10,610.97 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-ALP_exp` forks BSC at block **36,727,073**:

- PoC: 8,693,190.99 ALP → **10,610.966044 USDT** (tx `0x9983ca8e…67ca`).
- Registry notes: classes `vuln/access-control/missing-auth`.
