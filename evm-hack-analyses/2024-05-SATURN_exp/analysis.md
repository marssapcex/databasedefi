# 2024-05 — SATURN (BSC): on **any transfer into its own pair**, `_transfer` runs `autoLiquidityPairTokens` → burns SATURN **directly out of the pair's balance** and `sync()`s — an un-compensated reserve removal that breaks `x·y = k`; corner the pool to 500,000 SATURN, transfer 228,832 in so the burn nukes the reserve to 21,851 wei, sell back: 14.17 WBNB

**Incident summary:** **`Saturn`** (`0x9BDF251435cBC6774c7796632e9C80B233055b93`, BSC, Solidity `^0.8.19`) is an `ERC20Burnable` "deflationary" token with buy 10% / sell 5% taxes to a `tokenReciever` helper (contracts_Saturn.sol:245-264), per-tx limits `everyTimeBuyLimitAmount`/`everyTimeSellLimitAmount` (60-61), and the **"AutoNukeLP"** mechanic: on **every sell** (transfer to the pair) the contract burns `amount × burnRate` worth of SATURN **from the pair's own balance** and calls `pair.sync()` (267-281 → `autoLiquidityPairTokens` 321-328). That is an *un-compensated* removal of one side of the reserves — SATURN is deleted from the pair with no matching WBNB outflow and the pair accepts the shrunk balance as the new reserve, breaking `x·y = k` in the seller's favor.

Attack (BSC, block **38,488,209**, **May 2024**, tx `0x948132f219c0a1adbffbee5d9dc63bec676dd69341a6eca23790632cb9475312`; attacker EOA `0xc468D9A3a5557BfF457586438c130E3AFbeC2ff9`, contract `0xfcECDBC62DEe7233E1c831D06653b5bEa7845FcC`; SATURN/WBNB pair `0x49BA6c20D3e95374fc1b19D537884b5595AA6124`; flash 3,300 WBNB from Pancake V3 pool `0x36696169C63e42cd08ce11f5deeBbCeBae652050`):
1. **corners the pool's SATURN**: buys ~101.03M of the ~101.53M SATURN (sending the bought tokens to the creator address, throwing them away), thinning the pool's SATURN reserve to exactly `everyTimeSellLimitAmount` (500,000 SATURN) and pushing 3,204.5 WBNB in;
2. **transfers 228,832.95 SATURN into the pair** — the token's `_transfer` fires `autoLiquidityPairTokens`, **burning the pool's ~500,000-SATURN reserve down to 21,851 wei** and `sync()`ing: pool now ~0 SATURN / 3,220.3 WBNB;
3. **sells the 217,391.3 SATURN** (net of 5% tax) into the degenerate pool and pulls out **3,220.32 WBNB**;
4. repays the 3,300 WBNB flash (+1.65 fee): net **+14.17 WBNB**, zero up-front capital.

**Loss: ~15 BNB; net +14.17 WBNB.** Bug class: **broken AMM invariant via an un-compensated reserve burn on `transfer`-to-pair**.

| Field | Value |
|---|---|
| Date | May 2024 (block **38,488,209**) |
| Chain / block | BSC |
| Vulnerable contract | `Saturn` `0x9BDF251435cBC6774c7796632e9C80B233055b93` |
| Victim pool | SATURN/WBNB pair `0x49BA6c20D3e95374fc1b19D537884b5595AA6124` |
| Attacker | EOA `0xc468D9A3…2ff9` / contract `0xfcECDBC6…5FcC` |
| Attack tx | `0x948132f219c0a1adbffbee5d9dc63bec676dd69341a6eca23790632cb9475312` |
| Loss | **+14.17 WBNB** |
| Bug class | AutoNukeLP reserve burn |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SATURN_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SATURN_exp" (rewrite)

Corner pool to 500k → transfer-to-pair burns reserve to 21,851 wei + `sync` → sell → 3,220 WBNB out; net **+14.17 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-SATURN_exp` forks BSC at block **38,488,209**:

- PoC: flash 3,300 WBNB (fee 1.65); attacker 0 → 14.169 WBNB (tx `0x948132f2…5312`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage`.
