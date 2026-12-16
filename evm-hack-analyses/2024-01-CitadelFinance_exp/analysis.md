# 2024-01 — Citadel Finance: `CitadelRedeem.redeem()` converts "CIT worth $X" into WETH via `camelotRouter.getAmountsOut(...)` — the **live Camelot spot rate**; flash 4,500 WETH into the Camelot WETH/USDC pair (WETH reserve 220.6 → 4,720.6) so WETH is ~20× "cheap" in USDC, redeem $124 of CIT for 24.84 WETH, unwind: +21.33 WETH (~$93K total)

**Incident summary:** **`CitadelRedeem`** (`0x34b666992fcCe34669940ab6B017fE11e5750799`, Arbitrum One, Solidity v0.8.20, opt 1000) lets a staker burn redeemable CIT and receive the equivalent in the Citadel treasury's WETH (**treasury** `0x5ed32847e33844155c18944Ae84459404e432620`). To convert "CIT worth $X" into a WETH amount it asks the **live Camelot AMM pair** for the spot exchange rate via `camelotRouter.getAmountsOut(...)` (CITRedeem.sol:121-129) — trivially manipulable in one transaction. `CitadelStaking` deposits CIT at a fixed rate (`rate=1`) vesting linearly over 28 epochs × 6 h.

Attack (Arbitrum, fork 174,659,183 → block **174,662,726**, **Jan 27, 2024**, tx `0xf52a681bc76df1e3a61d9266e3a66c7388ef579d62373feb4fd0991d36006855`; attacker EOA `0xfcf88e5e1314ca3b6be7eed851568834233f8b49`, contract `0xfcbf411237ac830dc892edec054f15ba7f9ea5a6`; Camelot WETH/USDC pair `0x84652bb2539513BAf36e225c930Fdd8eaa63CE27`; Uni V3 flash pool `0xC31E54c7a869B9FcBEcc14363CF510d1c41fa443`):
1. stakes **2,653 CIT** (2% fee → 2,599.94 staked), waits for **92.855 CIT** to vest;
2. flash-borrows **4,500 WETH**; dumps it into the Camelot pair — WETH reserve 220.6 → **4,720.6**, USDC 497,811 → **23,329** (WETH ~20× cheaper);
3. `redeem(underlying=1, token=0, amount, rate=1)`: CIT's fixed USD value is 123.81 USD; the manipulated pool quotes **24.84 WETH** for 123.81 USDC and the treasury sends it;
4. swaps the 474,482 USDC back to ~4,498.7 WETH, repays 4,500 + 2.25 fee → net **+21.3276 WETH (~$48K)** this redeem; several redeems → **~$93K** total.

**Loss: ~$93K total; ~21.33 WETH this tx.** Bug class: **spot-price (AMM `getAmountsOut`) oracle manipulation via flash loan**.

| Field | Value |
|---|---|
| Date | Jan 27, 2024 (block **174,662,726**) |
| Chain / block | Arbitrum One |
| Vulnerable contract | `CitadelRedeem` `0x34b666992fcCe34669940ab6B017fE11e5750799` (v0.8.20, opt 1000) |
| Victim | Citadel treasury `0x5ed32847e33844155c18944Ae84459404e432620` |
| Manipulated pair | Camelot WETH/USDC `0x84652bb2539513BAf36e225c930Fdd8eaa63CE27` |
| Attacker | EOA `0xfcf88e5e…8b49` / contract `0xfcbf4112…a5a6` |
| Attack tx | `0xf52a681bc76df1e3a61d9266e3a66c7388ef579d62373feb4fd0991d36006855` |
| Loss | **~21.33 WETH (~$48K); ~$93K total** |
| Bug class | Camelot spot-rate `redeem` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CitadelFinance_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CitadelFinance_exp" (rewrite)

4,500 WETH flash → Camelot skew → redeem $124 CIT for 24.84 WETH → **+21.3276 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-CitadelFinance_exp` forks Arbitrum at block **174,662,726**:

- PoC: treasury payout +24.845; net **+21.3276 WETH** (tx `0xf52a681b…6855`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
