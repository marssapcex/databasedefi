# 2024-06 — UwuLend #1 (ETH): the sUSDe feed pushes **both** the EMA `price_oracle(0)` **and** the raw spot `get_p(0)` for five Curve pools into its 11-price median (plus one Uni V3 TWAP) — 6/11 entries attacker-moveable in one tx: flash >$3.6B, crash sUSDe −4.1%, open max-leverage sUSDe debt, swing price back +4.4%, self-liquidate at the 110% bonus: 811.50 WETH

**Incident summary:** UwuLend is an **Aave-V2 fork** lending market (`LendingPool` proxy `0x2409aF0251DCB89EE3Dee572629291f9B087c668`, `LIQUIDATION_CLOSE_FACTOR_PERCENT = 5000`, liquidation bonus for sUSDe→WETH 110% = `11_000`). It prices `sUSDe` through a custom feed **`sUSDePriceProviderBUniCatch`** (`0xd252953818bdf8507643c237877020398fa4b2e8`): `getPrice()` collects **11 candidate USDe-in-USD prices** across five Curve pools plus one Uniswap-V3 TWAP, sorts them and returns the **median** scaled by `sUSDeScalingFactor / 1000` (feed lines 47-55). Since the per-asset Chainlink source is unset, `AaveOracle` (`0xAC4A2aC76D639E10f2C05a41274c1aF85B772598`, AaveOracle.sol:611-625) falls through to the fallback oracle (`0x9Bc6333081…`). The fatal mistake: for each Curve pool the feed pushes **both** the manipulation-resistant EMA (`price_oracle(0)`) **and** the raw instantaneous marginal price (`get_p(0)`) into the array (lines 130-172) — making **6 of 11 entries** attacker-influenceable inside a single transaction, enough to move the median.

Attack (Ethereum mainnet, **June 2024**, attacker EOA `0x841ddf093f5188989fa1524e7b893de64b421f47`, contract `0xf19d66e82ffe8e203b30df9e81359f8a201517ad`):
1. flash-loans **>$3.6B** of assets and dumps USDe across the five Curve pools to push the spot legs **down** (median sUSDe price `103040982 → 98821237`, **−4.1%**);
2. opens a maximally-leveraged sUSDe **debt** position with a self-owned "victim" contract;
3. reverses the swaps to push the price back **up** (`98821237 → 103183678`, **+4.4%**), instantly making the self-owned position under-water;
4. **liquidates its own position** repeatedly, collecting the 110% bonus (plus bad-debt overshoot) in real WETH/WBTC/DAI reserves, borrows the rest against the stolen sUSDe collateral, repays all flash loans;
5. net **+811.50 WETH**; total loss across this and the follow-up tx ~**$19.3M**.

**Loss: ~$19.3M total (PoC 811.50 WETH).** Bug class: **oracle manipulation via Curve spot prices in the median feed (spot-price inclusion next to the EMA)**.

| Field | Value |
|---|---|
| Date | June 2024 |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `sUSDePriceProviderBUniCatch` `0xd252953818bdf8507643c237877020398fa4b2e8` |
| Oracle | `AaveOracle` `0xAC4A2aC76D639E10f2C05a41274c1aF85B772598` → fallback `0x9Bc6333081…` |
| Victim pool | UwuLend `LendingPool` `0x2409aF0251DCB89EE3Dee572629291f9B087c668` |
| Attacker | EOA `0x841ddf09…1f47` / contract `0xf19d66e8…17ad` |
| Loss | **~$19.3M total (PoC 811.50 WETH)** |
| Bug class | Curve spot in median oracle |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UwuLend_First_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UwuLend_First_exp" (rewrite)

Flash >$3.6B → USDe dumps move 5 spot legs → median sUSDe swings −4.1% / +4.4% → self-liquidate at 110%.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-UwuLend_First_exp` forks Ethereum at the attack block:

- PoC: median 103040982 → 98821237 → 103183678; net **+811.50 WETH**.
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack · vuln/oracle/spot-price`.
