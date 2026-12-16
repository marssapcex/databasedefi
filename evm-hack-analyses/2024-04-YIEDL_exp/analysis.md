# 2024-04 — YIEDL `SpotVault`: `redeem()` forwards caller-supplied `bytes[] dataList` entries straight to the max-approved 1inch router and **never checks `sharesToRedeem > 0`** — with 0 shares nothing is burned and every payout/NAV check trivially passes, yet the embedded `unoswapTo(attacker, …)` swaps still execute and move the vault's USDC/BTCB/BETH out: 20 iterations, 127.48 BNB

**Incident summary:** **`SpotVault`** (`0x4eDda16AB4f4cc46b160aBC42763BA63885862a4`, BSC, Solidity **v0.8.23**, optimizer 1/10, no proxy) is an ERC20-share multi-asset robo-vault: users deposit a token, the vault rotates AUM across an 11-asset portfolio (BNB, BTCB, ETH, BUSD + 7 alts, oracle-priced) via 1inch, and redemption burns shares and converts the pro-rata slice of each asset into the receiving asset. **`redeem()`** lets the caller pass an arbitrary `bytes[] calldata dataList` and blindly forwards **each entry** to the trusted 1inch `AggregationRouterV5` via `functionCall(dataList[i])` (SpotVault.sol:317-333); the vault had granted the 1inch router **max approval** over every portfolio token. The single enabler: `redeem()` **never checks `sharesToRedeem > 0`** — with `sharesToRedeem = 0`, nothing is burned, the pro-rata `rcvTokenAccumulator` is 0, the recipient payout is 0, and the NAV/slippage post-conditions all trivially pass — yet the attacker's embedded swaps still execute.

Attack (BSC, block **38,126,753**, **Apr 24, 2024**, live tx `0x49ca5e188c538b4f2efb45552f13309cc0dd1f3592eee54decfc9da54620c2ec`):
1. calls `redeem()` with `sharesToRedeem = 0` and `dataList` entries encoding `unoswapTo(attacker, …)` calldata that pull the vault's own USDC/BTCB/BETH out (`transferFrom(vault → pair)`) and swap them into WBNB;
2. routes the resulting BNB directly to the attacker EOA, never back to the vault;
3. loops the call **20 times**, each iteration siphoning a fixed slice;
4. net **+127.4847 BNB (~$77K)**.

**Loss: ~127.48 BNB (~$77K).** Bug class: **missing access-control / unchecked user-controlled swap calldata on a `sharesToRedeem = 0` redemption**.

| Field | Value |
|---|---|
| Date | Apr 24, 2024 (block **38,126,753**) |
| Chain / block | BSC |
| Vulnerable contract | `SpotVault` `0x4eDda16AB4f4cc46b160aBC42763BA63885862a4` (v0.8.23) |
| Victim | SpotVault portfolio (11 assets) |
| Attacker | PoC stand-in `0x1111…1111`; live tx below |
| Attack tx | `0x49ca5e188c538b4f2efb45552f13309cc0dd1f3592eee54decfc9da54620c2ec` |
| Loss | **+127.48 BNB** |
| Bug class | Zero-share `redeem` + arbitrary 1inch calldata |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *YIEDL_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "YIEDL_exp" (rewrite)

`redeem(shares=0, dataList=[1inch unoswapTo(attacker)])` ×20 → vault assets swapped to BNB → **+127.48 BNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-YIEDL_exp` forks BSC at block **38,126,753**:

- PoC: 20 iterations; attacker balance 127.6294 BNB; net **+127.4847 BNB** (tx `0x49ca5e18…c2ec`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/dependency/unsafe-external-call`.
